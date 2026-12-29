/**
 * Pratnalap Edge Platform Worker (Cloudflare Workers — Hardened v2.5)
 * Handles:
 *  - /llms.txt (proxied from GitHub data/llms.txt with 1h edge cache)
 *  - /<INDEXNOW_KEY>.txt (Bing IndexNow domain ownership verification)
 *  - /manifest.json & /sw.js (Real PWA installability + offline caching)
 *  - POST /api/contact (Rate-limited + Cloudflare Turnstile + Resend email)
 *  - GET/POST /api/react (Rate-limited Cloudflare KV post reaction counters)
 *  - POST /api/newsletter (Rate-limited Brevo API first-party subscription)
 *  - Clean security headers on proxied responses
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
  background_color: '#F4F6F8',
  theme_color: '#18355E',
  icons: [
    { src: env.PWA_ICON_192 || '/favicon.ico', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
    { src: env.PWA_ICON_512 || '/favicon.ico', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
  ]
});

const SERVICE_WORKER_JS = `const CACHE='pratnalap-v2.5';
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
      return jsonResp({ ok: true, version: '2.5.0', service: 'pratnalap-api', kv: !!env.DP_REACTIONS_KV, rateLimit: true, endpoints: ['/api/react', '/api/contact', '/api/newsletter', '/llms.txt', '/manifest.json', '/sw.js'] }, 200, cors);
    }

    // 1. /llms.txt
    if (url.pathname === '/llms.txt') {
      const src = env.LLMS_TXT_URL || 'https://raw.githubusercontent.com/easinarafat81/pratnalap-assets/main/data/llms.txt';
      const upstream = await fetch(src, { cf: { cacheTtl: 3600 } });
      return new Response(await upstream.text(), {
        status: upstream.ok ? 200 : 404,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }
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
        // Anti-spam per-IP sliding window: max 12 reaction toggles per minute per IP
        if (await isRateLimited(env, 'react', clientIp, 12, 60)) {
          return jsonResp({ ok: false, error: 'Too many reactions' }, 429, cors);
        }
        const cur = (await env.DP_REACTIONS_KV.get(`r:${pid}`, 'json')) || { great: 0, informative: 0, thoughtful: 0, keep: 0 };
        cur[rk] = Math.max(0, (Number(cur[rk]) || 0) + delta);
        await env.DP_REACTIONS_KV.put(`r:${pid}`, JSON.stringify(cur));
        return jsonResp(cur, 200, cors);
      }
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

    // 7. Default Pass-Through (Custom Domain Proxy + Modern Security Headers)
    const resp = await fetch(request);
    const out = new Response(resp.body, resp);
    out.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    out.headers.set('X-Content-Type-Options', 'nosniff');
    out.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    out.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    return out;
  }
};
