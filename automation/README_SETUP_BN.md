# প্রত্নালাপ v2.00 — ডিপ্লয়মেন্ট, ব্লগার ড্যাশবোর্ড ও অটোমেশন গাইড

এই ফোল্ডারে প্রত্নালাপ থিমের **Phase 0 থেকে Phase 3** পর্যন্ত সকল অটোমেশন, CDN স্প্লিট বিল্ড এবং Cloudflare Worker কনফিগারেশন প্রস্তুত রাখা হয়েছে।

---

## ১. তাৎক্ষণিক ব্যবহার (Standalone Theme — কোনো বাহ্যিক সেটআপ ছাড়াই চালু)

1. Blogger Dashboard → **Theme** → **Backup** (পুরোনো থিম ব্যাকআপ রাখুন)।
2. **Restore** → `pratnalap-theme-v2.0.xml` আপলোড করুন।
3. **Theme → Customize → Advanced → 04 Typography and Sizing** থেকে এখন **Main Title (H1)**, **H2/H3/H4**, **Post Card Title**, **Body Text**, **Article Body Text**, **Meta/Date/Badge Text** ও **Code** সাইজ বদলালে পুরো সাইটে একসাথে বদলে যাবে।

---

## ২. Blogger Dashboard থেকে যে কাজগুলো করতে হবে (লগইন প্রয়োজন)

1. **Settings → Crawlers and indexing → Enable custom robots.txt** চালু করে নিচের নিয়ম দিন:
   ```txt
   User-agent: *
   Disallow: /search?q=
   Disallow: /search?updated-max=
   Allow: /search/label/
   Allow: /

   Sitemap: https://pratnalap.blogspot.com/sitemap.xml
   Sitemap: https://pratnalap.blogspot.com/sitemap-pages.xml
   ```
2. **Settings → Enable custom robots header tags**:
   - Home page: `all`
   - Archive and search pages: `noindex, noodp` (থিমের `<head>` লেবেল পেজকে `index, follow` রাখবে এবং `/search?q=` ও `updated-max` পেজকে `noindex, follow` রাখবে)
   - Posts and pages: `all`
3. **Static Hub Pages তৈরি (যদি এখনো না থাকে)**:
   নিচের স্লাগগুলোতে খালি (বা সংক্ষিপ্ত ভূমিকাসহ) Static Page প্রকাশ করলে থিমের বিল্ট-ইন হাব স্বয়ংক্রিয়ভাবে রেন্ডার হবে:
   - `/p/timeline.html` (টাইমলাইন)
   - `/p/atlas.html` (মানচিত্র)
   - `/p/figures.html` (ব্যক্তিত্ব)
   - `/p/eras.html` (যুগ)
   - `/p/glossary.html` (শব্দকোষ)
   - `/p/sources.html` (তথ্যসূত্র)
   - `/p/paths.html` (পাঠক্রম)
   - `/p/quiz.html` (কুইজ)
4. **Layout → `LinkList95` (Theme Feature Settings)**:
   নিচের কী-গুলোতে আপনার আইডি ও অটোমেশন URL বসান:
   - `ga4_id` → আপনার Google Analytics 4 ID (`G-XXXXXXXXXX`)
   - `adsense_id` → AdSense Publisher ID (`ca-pub-...`) — ফাঁকা রাখলে Blogger Earnings থেকে নেবে
   - `meta_index_url` → `https://cdn.jsdelivr.net/gh/<USER>/pratnalap-assets@main/data/pratnalap-index.json`
   - `search_index_url` → `https://cdn.jsdelivr.net/gh/<USER>/pratnalap-assets@main/data/search-index.json`
   - `contact_endpoint` → `https://<worker-url>/api/contact`
   - `turnstile_sitekey` → Cloudflare Turnstile Site Key
   - `reactions_endpoint` → `https://<worker-url>/api/react`
   - `newsletter_endpoint` → `https://<worker-url>/api/newsletter` (ফাঁকা থাকলে Follow.it ব্যবহার হবে)
   - `contact_fallback_email` → সরাসরি সম্পাদকীয় ইমেইল

---

## ৩. ঐচ্ছিক CDN-Split সুপার-ফাস্ট বিল্ড (~85% কম ইনলাইন HTML)

1. GitHub-এ `pratnalap-assets` নামে পাবলিক রেপো তৈরি করুন।
2. `cdn-release/assets/` ফোল্ডারটি রেপোতে পুশ করে `v2.0.0` ট্যাগ রিলিজ করুন।
3. এরপর `cdn-release/pratnalap-theme-v2.0-cdn.xml` Blogger-এ Restore করুন (SHA-384 SRI নিরাপত্তা সহ)।

---

## ৪. GitHub Actions অটোমেশন চালু (Index + Search + llms.txt + IndexNow + PSI)

1. `automation/github-actions/*.yml` ফাইলগুলো আপনার রেপোর `.github/workflows/` ফোল্ডারে এবং `automation/scripts/` ফোল্ডারটি রেপোতে কপি করুন।
2. GitHub Repo → **Settings → Secrets and variables → Actions**-এ যোগ করুন:
   - Secrets: `BLOGGER_BLOG_ID`, `BLOGGER_API_KEY`, `INDEXNOW_KEY`, `PSI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`
   - Variables: `BLOG_ORIGIN` (যেমন `https://pratnalap.blogspot.com` বা কাস্টম ডোমেইন), `INDEXNOW_HOST` (কাস্টম ডোমেইন)

---

## ৫. Cloudflare Worker ডিপ্লয়মেন্ট (কাস্টম ডোমেইন / API)

```bash
cd automation/cloudflare-worker
npx wrangler kv namespace create DP_REACTIONS_KV
# প্রাপ্ত id wrangler.toml-এ বসান
npx wrangler secret put TURNSTILE_SECRET
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put BREVO_API_KEY
npx wrangler secret put INDEXNOW_KEY
npx wrangler deploy
```

এরপর Worker URL-টি `LinkList95`-এর `contact_endpoint`, `reactions_endpoint` এবং `newsletter_endpoint`-এ যুক্ত করুন।
