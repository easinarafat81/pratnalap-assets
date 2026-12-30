#!/usr/bin/env node
/**
 * Pratnalap Weekly Health Check:
 * 1. Google PageSpeed Insights API v5 (Mobile + Desktop Core Web Vitals)
 * 2. Broken Link Scanner across latest 20 posts
 * 3. Telegram Bot Alert Summary (Bengali)
 */
const BLOG_ORIGIN = (process.env.BLOG_ORIGIN || 'https://pratnalap.blogspot.com').replace(/\/$/, '');
const PSI_API_KEY = (process.env.PSI_API_KEY || '').trim();
const TG_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
const TG_CHAT = (process.env.TELEGRAM_CHAT_ID || '').trim();

async function checkPsi(url, strategy) {
  const ep = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(url)}&strategy=${strategy}&category=performance&category=seo&category=accessibility` + (PSI_API_KEY ? `&key=${encodeURIComponent(PSI_API_KEY)}` : '');
  const res = await fetch(ep);
  if (!res.ok) return { strategy, error: `HTTP ${res.status}` };
  const data = await res.json();
  const cats = data?.lighthouseResult?.categories || {};
  const audits = data?.lighthouseResult?.audits || {};
  return {
    strategy,
    perf: Math.round((cats.performance?.score || 0) * 100),
    seo: Math.round((cats.seo?.score || 0) * 100),
    a11y: Math.round((cats.accessibility?.score || 0) * 100),
    lcp: audits['largest-contentful-paint']?.displayValue || 'n/a',
    cls: audits['cumulative-layout-shift']?.displayValue || 'n/a',
    inp: audits['interaction-to-next-paint']?.displayValue || audits['total-blocking-time']?.displayValue || 'n/a'
  };
}

async function checkBrokenLinks() {
  const broken = [];
  const res = await fetch(`${BLOG_ORIGIN}/feeds/posts/default?alt=json&max-results=20`);
  if (!res.ok) return [{ url: BLOG_ORIGIN, status: res.status }];
  const data = await res.json();
  const urls = new Set();
  for (const en of (data?.feed?.entry || [])) {
    const html = en.content?.$t || '';
    const matches = html.matchAll(/href=["'](https?:\/\/[^"']+)["']/gi);
    for (const m of matches) {
      if (urls.size < 40) urls.add(m[1]);
    }
  }
  for (const u of urls) {
    try {
      const r = await fetch(u, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(7000) });
      if (r.status === 404 || r.status >= 500) broken.push({ url: u, status: r.status });
    } catch (e) {
      broken.push({ url: u, status: 'TIMEOUT/ERR' });
    }
  }
  return broken;
}

async function sendTelegram(text) {
  if (!TG_TOKEN || !TG_CHAT) return;
  await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: TG_CHAT, text })
  });
}

async function fetchEditorialAudit() {
  try {
    const r = await fetch('https://cdn.jsdelivr.net/gh/easinarafat81/pratnalap-assets@main/data/editorial-audit.json', { signal: AbortSignal.timeout(7000) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

async function main() {
  const [mob, desk, broken, edAudit] = await Promise.all([
    checkPsi(BLOG_ORIGIN, 'mobile'),
    checkPsi(BLOG_ORIGIN, 'desktop'),
    checkBrokenLinks(),
    fetchEditorialAudit()
  ]);

  const lines = [
    `📊 প্রত্নালাপ সাপ্তাহিক স্বাস্থ্য রিপোর্ট (${BLOG_ORIGIN})`,
    mob.error ? `📱 মোবাইল PSI ত্রুটি: ${mob.error}` : `📱 মোবাইল: Perf ${mob.perf} | SEO ${mob.seo} | A11y ${mob.a11y} | LCP ${mob.lcp} | CLS ${mob.cls}`,
    desk.error ? `🖥 ডেস্কটপ PSI ত্রুটি: ${desk.error}` : `🖥 ডেস্কটপ: Perf ${desk.perf} | SEO ${desk.seo} | A11y ${desk.a11y} | LCP ${desk.lcp} | CLS ${desk.cls}`,
    `🔗 ভাঙা লিংক: ${broken.length}টি`
  ];
  if (edAudit && edAudit.counts) {
    const c = edAudit.counts;
    lines.push(`🧭 এডিটোরিয়াল লিন্টার (${edAudit.totalPosts} পোস্ট): সূত্র নেই ${c.missingSources} | অনির্দিষ্ট স্থান ${c.unmappedPlaces} | keyFacts নেই ${c.missingKeyFacts} | ভুল লেবেল ${c.badLabels}`);
  }
  for (const b of broken.slice(0, 10)) lines.push(`  • [${b.status}] ${b.url}`);

  const summary = lines.join('\n');
  console.log(summary);
  await sendTelegram(summary);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
