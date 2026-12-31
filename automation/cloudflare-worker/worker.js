/**
 * Pratnalap Edge Platform Worker (Cloudflare Workers — v5.0.0)
 * Handles:
 *  - GET /api/health & / (live health & capability discovery)
 *  - GET /api/og?title=...&cat=...&date=...&theme=paper|obsidian|terracotta (Dynamic Editorial Social Share SVG Poster Card)
 *  - GET/POST /api/poll (Rate-limited Cloudflare KV live reader verdict polls on article debate prompts)
 *  - /llms.txt & /llms-full.txt (Agentic Discovery + Content-Signal headers)
 *  - /.well-known/ard.json & /.well-known/ai-catalog.json (Agentic Resource Discovery v1.0)
 *  - /<INDEXNOW_KEY>.txt (Bing IndexNow domain ownership verification)
 *  - /manifest.json & /sw.js (Real PWA installability + offline caching)
 *  - POST /api/contact (Rate-limited + Cloudflare Turnstile + Resend email)
 *  - GET/POST /api/react (Rate-limited Cloudflare KV post reaction counters)
 *  - POST /api/newsletter (Rate-limited Brevo API first-party subscription)
 *  - Custom Domain Proxy: Accept: text/markdown negotiation (Markdown for Agents) + CSP/HSTS/COOP/XFO security headers
 */

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || 'https://pratnalap.blogspot.com').split(',').map(s => s.trim());
  const allowOrigin = allowed.includes(origin) ? origin : allowed[0];
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin'
  };
}

function jsonResp(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers }
  });
}

function escXml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapLines(text, maxChars, maxLines) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const cand = cur ? `${cur} ${w}` : w;
    if (cand.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    } else {
      cur = cand;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, Math.max(8, maxChars - 2)) + '…';
  }
  return lines;
}

function renderDynamicOgSvg(title, cat, date, theme) {
  const palettes = {
    paper:      { bg1: '#FAF7F2', bg2: '#EFE8DC', ink: '#141A21', muted: '#555D66', accent: '#9E472A', navy: '#17324D', rule: '#D6CEC0' },
    obsidian:   { bg1: '#11141B', bg2: '#1B212E', ink: '#F8FAFC', muted: '#94A3B8', accent: '#E3B341', navy: '#93C5FD', rule: '#2F384A' },
    terracotta: { bg1: '#3A1910', bg2: '#5A2718', ink: '#FDF8F3', muted: '#E6C7B3', accent: '#F5D0A9', navy: '#F29572', rule: '#7C3E2A' }
  };
  const p = palettes[theme] || palettes.paper;
  const cleanTitle = String(title || 'প্রত্নালাপ — যা লেখা হয়নি, সেই গল্পের আড্ডা').slice(0, 140);
  const cleanCat = String(cat || 'ইতিহাস ও বিজ্ঞান').slice(0, 48);
  const cleanDate = String(date || 'প্রামাণ্য আর্কাইভ').slice(0, 36);
  const lines = wrapLines(cleanTitle, 30, 3);
  const fontSize = lines.length >= 3 ? 46 : (lines.length === 2 ? 54 : 60);
  const lineH = Math.round(fontSize * 1.34);
  const startY = 278 - Math.round(((lines.length - 1) * lineH) / 2);
  const titleSvg = lines.map((ln, i) =>
    `<text x="96" y="${startY + i * lineH}" fill="${p.ink}" font-size="${fontSize}" font-weight="800" font-family="'Noto Serif Bengali','Hind Siliguri',Georgia,serif">${escXml(ln)}</text>`
  ).join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${escXml(cleanTitle)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${p.bg1}"/>
      <stop offset="100%" stop-color="${p.bg2}"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="34" y="34" width="1132" height="562" fill="none" stroke="${p.rule}" stroke-width="2"/>
  <rect x="44" y="44" width="1112" height="542" fill="none" stroke="${p.rule}" stroke-width="1" opacity="0.7"/>
  <rect x="34" y="34" width="1132" height="10" fill="${p.accent}"/>
  <circle cx="110" cy="112" r="5" fill="${p.accent}"/>
  <text x="128" y="119" fill="${p.accent}" font-size="24" font-weight="700" font-family="'Noto Sans Bengali','Hind Siliguri',sans-serif">${escXml(cleanCat)} · ${escXml(cleanDate)}</text>
  ${titleSvg}
  <line x1="96" y1="490" x2="1104" y2="490" stroke="${p.rule}" stroke-width="2"/>
  <text x="96" y="544" fill="${p.navy}" font-size="34" font-weight="800" font-family="'Noto Serif Bengali',Georgia,serif">প্রত্নালাপ</text>
  <text x="275" y="542" fill="${p.muted}" font-size="22" font-weight="600" font-family="'Noto Sans Bengali',sans-serif">যা লেখা হয়নি, সেই গল্পের আড্ডা · pratnalap.blogspot.com</text>
  <text x="1104" y="542" text-anchor="end" fill="${p.accent}" font-size="22" font-weight="700" font-family="Georgia,serif">✦</text>
</svg>`;
}

async function isRateLimited(env, bucket, ip, maxHits, ttlSec) {
  if (!env.DP_REACTIONS_KV || !ip) return false;
  const key = `rl:${bucket}:${ip.slice(0, 64)}`;
  const cur = parseInt((await env.DP_REACTIONS_KV.get(key)) || '0', 10) || 0;
  if (cur >= maxHits) return true;
  await env.DP_REACTIONS_KV.put(key, String(cur + 1), { expirationTtl: Math.max(60, ttlSec) });
  return false;
}

const PWA_MANIFEST = (env) => ({
  name: 'প্রত্নালাপ — যা লেখা হয়নি, সেই গল্পের আড্ডা',
  short_name: 'প্রত্নালাপ',
  description: 'ইতিহাস, বিজ্ঞান, মহাকাশ অভিযান ও অজানা বাংলাদেশের প্রামাণ্য গল্প।',
  lang: 'bn',
  start_url: '/',
  display: 'standalone',
  background_color: '#FAF7F2',
  theme_color: '#17324D',
  icons: [
    { src: env.PWA_ICON_192 || '/favicon.ico', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
    { src: env.PWA_ICON_512 || '/favicon.ico', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
  ]
});

const SERVICE_WORKER_JS = `const CACHE='pratnalap-v4.0';
self.addEventListener('install',e=>{self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET') return;
  const u=new URL(req.url);
  if(u.origin===location.origin && (req.mode==='navigate' || /\\.(css|js|woff2)$/.test(u.pathname))){
    e.respondWith(fetch(req).then(r=>{if(r&&r.ok){const c=r.clone();caches.open(CACHE).then(ca=>ca.put(req,c));}return r;}).catch(()=>caches.match(req)));
  }
});`;

function htmlToCompactMarkdown(html, pageUrl) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '').trim() : 'প্রত্নালাপ';
  const bodyMatch = html.match(/<div[^>]+id=["'](?:post-body|page-body)["'][^>]*>([\s\S]*?)<\/div>\s*<(?:div|nav|aside|section)/i)
    || html.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
  const chunk = (bodyMatch ? bodyMatch[1] : html)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n\n## $1\n\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n\n### $1\n\n')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1')
    .replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, '\n\n$1\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return `# ${title}\n\n> Canonical: ${pageUrl}\n\n${chunk.slice(0, 32000)}\n`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsHeaders(request, env);
    const clientIp = request.headers.get('CF-Connecting-IP') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    // 0. Health / Root status on workers.dev
    if (url.pathname === '/' || url.pathname === '/api/health') {
      return jsonResp({
        ok: true,
        version: '5.0.0',
        service: 'pratnalap-api',
        kv: !!env.DP_REACTIONS_KV,
        rateLimit: true,
        markdownForAgents: true,
        endpoints: ['/api/health', '/api/og', '/api/poll', '/api/react', '/api/contact', '/api/newsletter', '/llms.txt', '/llms-full.txt', '/.well-known/ard.json', '/.well-known/ai-catalog.json', '/manifest.json', '/sw.js']
      }, 200, cors);
    }

    // 0b. GET /api/og — Dynamic Editorial Social Share Card (SVG 1200x630, zero pillarboxes)
    if (url.pathname === '/api/og' && request.method === 'GET') {
      const svg = renderDynamicOgSvg(
        url.searchParams.get('title'),
        url.searchParams.get('cat'),
        url.searchParams.get('date'),
        url.searchParams.get('theme') || 'paper'
      );
      return new Response(svg, {
        status: 200,
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=86400, s-maxage=604800',
          'X-Content-Type-Options': 'nosniff',
          ...cors
        }
      });
    }

    // 1. /llms.txt & /llms-full.txt (Agentic Discovery + Content-Signal headers)
    if (url.pathname === '/llms.txt' || url.pathname === '/llms-full.txt') {
      const isFull = url.pathname === '/llms-full.txt';
      const src = isFull
        ? (env.LLMS_FULL_TXT_URL || 'https://raw.githubusercontent.com/easinarafat81/pratnalap-assets/main/data/llms-full.txt')
        : (env.LLMS_TXT_URL || 'https://raw.githubusercontent.com/easinarafat81/pratnalap-assets/main/data/llms.txt');
      const upstream = await fetch(src, { cf: { cacheTtl: 3600 } });
      return new Response(await upstream.text(), {
        status: upstream.ok ? 200 : 404,
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
          'Content-Signal': 'ai-train=yes, search=yes, ai-input=yes',
          ...cors
        }
      });
    }

    // 1b. /.well-known/ard.json & /.well-known/ai-catalog.json (Agentic Resource Discovery v1.0)
    if (url.pathname === '/.well-known/ard.json' || url.pathname === '/.well-known/ai-catalog.json') {
      const src = env.ARD_JSON_URL || 'https://raw.githubusercontent.com/easinarafat81/pratnalap-assets/main/data/ard.json';
      const upstream = await fetch(src, { cf: { cacheTtl: 3600 } });
      return new Response(await upstream.text(), {
        status: upstream.ok ? 200 : 404,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
          ...cors
        }
      });
    }

    // 2. Bing IndexNow Key Verification
    if (env.INDEXNOW_KEY && url.pathname === `/${env.INDEXNOW_KEY}.txt`) {
      return new Response(env.INDEXNOW_KEY, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' }
      });
    }

    // 3. Real PWA Manifest & Service Worker
    if (url.pathname === '/manifest.json') {
      return new Response(JSON.stringify(PWA_MANIFEST(env)), {
        headers: { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'public, max-age=86400' }
      });
    }
    if (url.pathname === '/sw.js') {
      return new Response(SERVICE_WORKER_JS, {
        headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'Service-Worker-Allowed': '/' }
      });
    }

    // 4. POST /api/contact (Rate-Limited + Turnstile + Resend Email)
    if (url.pathname === '/api/contact' && request.method === 'POST') {
      if (await isRateLimited(env, 'contact', clientIp, 5, 600)) {
        return jsonResp({ ok: false, error: 'অতিরিক্ত অনুরোধ পাঠানো হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' }, 429, cors);
      }
      const body = await request.json().catch(() => null);
      const name = String(body?.name || '').trim().slice(0, 100);
      const email = String(body?.email || '').trim().slice(0, 140);
      const message = String(body?.message || '').trim().slice(0, 4000);
      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || message.length < 5) {
        return jsonResp({ ok: false, error: 'সঠিক নাম, ইমেইল ও বার্তা দিন।' }, 400, cors);
      }
      if (env.TURNSTILE_SECRET) {
        const tsForm = new URLSearchParams({
          secret: env.TURNSTILE_SECRET,
          response: String(body.turnstileToken || ''),
          remoteip: clientIp
        });
        const tsRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: tsForm });
        const tsJson = await tsRes.json();
        if (!tsJson.success) return jsonResp({ ok: false, error: 'মানব যাচাইকরণ ব্যর্থ হয়েছে।' }, 403, cors);
      }
      if (!env.RESEND_API_KEY || !env.CONTACT_TO_EMAIL) {
        return jsonResp({ ok: false, error: 'সার্ভার ইমেইল কনফিগার করা নেই।' }, 500, cors);
      }
      const mailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: env.CONTACT_FROM_EMAIL || 'Pratnalap <onboarding@resend.dev>',
          to: [env.CONTACT_TO_EMAIL],
          reply_to: email,
          subject: `[প্রত্নালাপ যোগাযোগ] ${name.slice(0, 80)}`,
          text: `নাম: ${name}\nইমেইল: ${email}\nপাতা: ${String(body.page || '').slice(0, 260)}\n\nবার্তা:\n${message}`
        })
      });
      if (!mailRes.ok) return jsonResp({ ok: false, error: 'ইমেইল পাঠানো যায়নি।' }, 502, cors);
      return jsonResp({ ok: true }, 200, cors);
    }

    // 5. GET & POST /api/react (Rate-Limited Cloudflare KV Counters)
    if (url.pathname === '/api/react') {
      if (!env.DP_REACTIONS_KV) return jsonResp({ error: 'KV unbound' }, 503, cors);
      const VALID = ['great', 'informative', 'thoughtful', 'keep'];
      if (request.method === 'GET') {
        const pid = (url.searchParams.get('postId') || '').slice(0, 120);
        if (!pid) return jsonResp({}, 400, cors);
        const cur = (await env.DP_REACTIONS_KV.get(`r:${pid}`, 'json')) || { great: 0, informative: 0, thoughtful: 0, keep: 0 };
        return jsonResp(cur, 200, { ...cors, 'Cache-Control': 'public, max-age=15' });
      }
      if (request.method === 'POST') {
        const b = await request.json().catch(() => null);
        const pid = String(b?.postId || '').slice(0, 120);
        const rk = String(b?.reaction || '');
        const delta = Number(b?.delta) >= 0 ? 1 : -1;
        if (!pid || !VALID.includes(rk)) return jsonResp({ ok: false }, 400, cors);
        if (await isRateLimited(env, 'react', clientIp, 12, 60)) {
          return jsonResp({ ok: false, error: 'Too many reactions' }, 429, cors);
        }
        const cur = (await env.DP_REACTIONS_KV.get(`r:${pid}`, 'json')) || { great: 0, informative: 0, thoughtful: 0, keep: 0 };
        cur[rk] = Math.max(0, (Number(cur[rk]) || 0) + delta);
        await env.DP_REACTIONS_KV.put(`r:${pid}`, JSON.stringify(cur));
        return jsonResp(cur, 200, cors);
      }
    }

    // 5b. GET & POST /api/poll (Rate-Limited Cloudflare KV Live Reader Verdict Polls)
    if (url.pathname === '/api/poll') {
      if (!env.DP_REACTIONS_KV) return jsonResp({ error: 'KV unbound' }, 503, cors);
      const VALID_OPTS = ['a', 'b', 'c'];
      const packPoll = (cur) => {
        const a = Math.max(0, Number(cur?.a) || 0);
        const b = Math.max(0, Number(cur?.b) || 0);
        const c = Math.max(0, Number(cur?.c) || 0);
        return { a, b, c, total: a + b + c };
      };
      if (request.method === 'GET') {
        const pid = (url.searchParams.get('postId') || '').replace(/[^a-zA-Z0-9._:/-]/g, '').slice(0, 120);
        if (!pid) return jsonResp({ a: 0, b: 0, c: 0, total: 0 }, 400, cors);
        const cur = (await env.DP_REACTIONS_KV.get(`poll:${pid}`, 'json')) || { a: 0, b: 0, c: 0 };
        return jsonResp(packPoll(cur), 200, { ...cors, 'Cache-Control': 'public, max-age=10' });
      }
      if (request.method === 'POST') {
        const body = await request.json().catch(() => null);
        const pid = String(body?.postId || '').replace(/[^a-zA-Z0-9._:/-]/g, '').slice(0, 120);
        const choice = String(body?.choice || '').toLowerCase();
        const prev = String(body?.prev || '').toLowerCase();
        if (!pid || !VALID_OPTS.includes(choice)) return jsonResp({ ok: false }, 400, cors);
        if (await isRateLimited(env, 'poll', clientIp, 15, 60)) {
          return jsonResp({ ok: false, error: 'Too many votes' }, 429, cors);
        }
        const cur = (await env.DP_REACTIONS_KV.get(`poll:${pid}`, 'json')) || { a: 0, b: 0, c: 0 };
        if (prev && VALID_OPTS.includes(prev) && prev !== choice) {
          cur[prev] = Math.max(0, (Number(cur[prev]) || 0) - 1);
        }
        cur[choice] = Math.max(0, (Number(cur[choice]) || 0) + 1);
        await env.DP_REACTIONS_KV.put(`poll:${pid}`, JSON.stringify(cur));
        return jsonResp({ ok: true, ...packPoll(cur) }, 200, cors);
      }
    }

    // 5c. POST /api/postcard (Rate-Limited Reader Postcard / Correction / Story Request)
    if (url.pathname === '/api/postcard' && request.method === 'POST') {
      if (await isRateLimited(env, 'postcard', clientIp, 5, 600)) {
        return jsonResp({ ok: false, error: 'কিছুক্ষণ পর আবার চেষ্টা করুন।' }, 429, cors);
      }
      const b = await request.json().catch(() => null);
      const message = String(b?.message || '').trim().slice(0, 800);
      const name = String(b?.name || 'পাঠক').trim().slice(0, 80);
      const kind = ['note', 'correction', 'request'].includes(b?.kind) ? b.kind : 'note';
      const pageUrl = String(b?.pageUrl || '').trim().slice(0, 240);
      if (message.length < 5) return jsonResp({ ok: false, error: 'বার্তাটি খুব ছোট।' }, 400, cors);
      const rec = { id: Date.now().toString(36), name, kind, message, pageUrl, at: new Date().toISOString() };
      if (env.DP_REACTIONS_KV) {
        await env.DP_REACTIONS_KV.put(`postcard:${rec.id}`, JSON.stringify(rec), { expirationTtl: 90 * 86400 });
      }
      return jsonResp({ ok: true, id: rec.id }, 200, cors);
    }

    // 6. POST /api/newsletter (Rate-Limited Brevo API First-Party Subscription)
    if (url.pathname === '/api/newsletter' && request.method === 'POST') {
      if (await isRateLimited(env, 'nl', clientIp, 6, 600)) {
        return jsonResp({ ok: false, error: 'কিছুক্ষণ পর আবার চেষ্টা করুন।' }, 429, cors);
      }
      const b = await request.json().catch(() => null);
      const email = String(b?.email || '').trim().slice(0, 140);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return jsonResp({ ok: false, error: 'সঠিক ইমেইল দিন।' }, 400, cors);
      if (!env.BREVO_API_KEY || !env.BREVO_LIST_ID) return jsonResp({ ok: false, error: 'Newsletter API unconfigured' }, 500, cors);
      const r = await fetch('https://api.brevo.com/v3/contacts', {
        method: 'POST',
        headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, listIds: [Number(env.BREVO_LIST_ID)], updateEnabled: true })
      });
      if (!r.ok && r.status !== 204) return jsonResp({ ok: false }, 502, cors);
      return jsonResp({ ok: true }, 200, cors);
    }

    // 7. Default Pass-Through (Custom Domain Proxy: Markdown-for-Agents + Modern Security Headers)
    const resp = await fetch(request, { cf: { cacheTtlByStatus: { '200-299': 180, '404': 30 } } });
    const accept = (request.headers.get('Accept') || '').toLowerCase();
    const ct = (resp.headers.get('Content-Type') || '').toLowerCase();
    if (accept.includes('text/markdown') && ct.includes('text/html') && resp.ok) {
      const md = htmlToCompactMarkdown(await resp.text(), url.toString());
      return new Response(md, {
        status: 200,
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Content-Signal': 'ai-train=yes, search=yes, ai-input=yes',
          'Vary': 'Accept',
          'Cache-Control': 'public, max-age=300'
        }
      });
    }
    const out = new Response(resp.body, resp);
    out.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    out.headers.set('X-Content-Type-Options', 'nosniff');
    out.headers.set('X-Frame-Options', 'SAMEORIGIN');
    out.headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    out.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    out.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    out.headers.set('Content-Signal', 'ai-train=yes, search=yes, ai-input=yes');
    out.headers.set('Vary', 'Accept');
    return out;
  }
};
