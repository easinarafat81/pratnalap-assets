#!/usr/bin/env node
/**
 * Pratnalap Automation — Central Index, Full-Archive Search Index, llms.txt & Bing IndexNow
 * Zero external npm dependencies (Node.js 20+ native fetch).
 */
import fs from 'node:fs';
import path from 'node:path';

const BLOG_ORIGIN = (process.env.BLOG_ORIGIN || 'https://pratnalap.blogspot.com').replace(/\/$/, '');
const BLOG_ID = (process.env.BLOG_ID || '').trim();
const BLOGGER_API_KEY = (process.env.BLOGGER_API_KEY || '').trim();
const INDEXNOW_KEY = (process.env.INDEXNOW_KEY || '').trim();
const INDEXNOW_HOST = (process.env.INDEXNOW_HOST || '').trim();
const OUT_DIR = path.resolve(process.cwd(), 'data');

fs.mkdirSync(OUT_DIR, { recursive: true });

function stripHtml(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractDpMeta(html) {
  const m = String(html || '').match(/<script[^>]*class=["'][^"']*dp-meta[^"']*["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!m) return {};
  try { return JSON.parse(m[1].trim()) || {}; } catch { return {}; }
}

function splitLabels(labels) {
  const out = { category: [], era: [], people: [], places: [], series: [] };
  for (const raw of (labels || [])) {
    const t = String(raw || '').trim();
    if (!t || t.startsWith('#')) continue;
    if (t.startsWith('যুগ:')) out.era.push(t.slice(4).trim());
    else if (t.startsWith('ব্যক্তি:')) out.people.push(t.slice(7).trim());
    else if (t.startsWith('স্থান:')) out.places.push(t.slice(6).trim());
    else if (t.startsWith('সিরিজ:')) out.series.push(t.slice(6).trim());
    else out.category.push(t);
  }
  return out;
}

function firstImage(html, thumb) {
  if (thumb) return thumb;
  const m = String(html || '').match(/<img[^>]+src=["']([^"']+)["']/i);
  return m ? m[1] : '';
}

async function fetchAllPostsViaFeed() {
  const posts = [];
  let start = 1;
  while (start <= 2000) {
    const url = `${BLOG_ORIGIN}/feeds/posts/default?alt=json&max-results=150&start-index=${start}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Feed HTTP ${res.status} at start-index=${start}`);
    const data = await res.json();
    const entries = data?.feed?.entry || [];
    if (!entries.length) break;
    for (const en of entries) {
      const alt = (en.link || []).find(l => l.rel === 'alternate')?.href || '';
      const html = en.content?.$t || en.summary?.$t || '';
      const rawLabels = (en.category || []).map(c => c.term).filter(Boolean);
      const groups = splitLabels(rawLabels);
      const meta = extractDpMeta(html);
      const plain = stripHtml(html);
      posts.push({
        title: (en.title?.$t || '').trim(),
        url: alt,
        labels: groups.category,
        era: meta.era || groups.era[0] || null,
        people: Array.isArray(meta.people) && meta.people.length ? meta.people : groups.people,
        places: Array.isArray(meta.places) && meta.places.length ? meta.places : groups.places.map(n => ({ name: n })),
        series: meta.series || groups.series[0] || null,
        eventStart: meta.eventStart ?? null,
        eventEnd: meta.eventEnd ?? null,
        eventMonthDay: meta.eventMonthDay || null,
        approx: !!meta.approx,
        evidenceLevel: meta.evidenceLevel || null,
        keyFacts: Array.isArray(meta.keyFacts) ? meta.keyFacts : [],
        sources: Array.isArray(meta.sources) ? meta.sources : [],
        claims: Array.isArray(meta.claims) ? meta.claims : [],
        img: firstImage(html, en.media$thumbnail?.url || ''),
        summary: plain.slice(0, 180),
        publishedIso: en.published?.$t || '',
        updatedIso: en.updated?.$t || ''
      });
    }
    const total = parseInt(data?.feed?.openSearch$totalResults?.$t || '0', 10);
    start += entries.length;
    if (entries.length < 150 || (total && posts.length >= total)) break;
  }
  return posts;
}

async function fetchAllPostsViaApiV3() {
  const posts = [];
  let pageToken = '';
  while (true) {
    const u = `https://www.googleapis.com/blogger/v3/blogs/${encodeURIComponent(BLOG_ID)}/posts?key=${encodeURIComponent(BLOGGER_API_KEY)}&maxResults=100&fetchImages=true` + (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '');
    const res = await fetch(u);
    if (!res.ok) throw new Error(`Blogger API v3 HTTP ${res.status}`);
    const data = await res.json();
    for (const p of (data.items || [])) {
      const groups = splitLabels(p.labels || []);
      const meta = extractDpMeta(p.content || '');
      const plain = stripHtml(p.content || '');
      posts.push({
        title: (p.title || '').trim(),
        url: p.url || '',
        labels: groups.category,
        era: meta.era || groups.era[0] || null,
        people: Array.isArray(meta.people) && meta.people.length ? meta.people : groups.people,
        places: Array.isArray(meta.places) && meta.places.length ? meta.places : groups.places.map(n => ({ name: n })),
        series: meta.series || groups.series[0] || null,
        eventStart: meta.eventStart ?? null,
        eventEnd: meta.eventEnd ?? null,
        eventMonthDay: meta.eventMonthDay || null,
        approx: !!meta.approx,
        evidenceLevel: meta.evidenceLevel || null,
        keyFacts: Array.isArray(meta.keyFacts) ? meta.keyFacts : [],
        sources: Array.isArray(meta.sources) ? meta.sources : [],
        claims: Array.isArray(meta.claims) ? meta.claims : [],
        img: firstImage(p.content || '', p.images?.[0]?.url || ''),
        summary: plain.slice(0, 180),
        publishedIso: p.published || '',
        updatedIso: p.updated || ''
      });
    }
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }
  return posts;
}

function buildLlmsTxt(posts) {
  const cats = new Map();
  for (const p of posts) {
    for (const c of (p.labels || [])) cats.set(c, (cats.get(c) || 0) + 1);
  }
  const topCats = [...cats.entries()].sort((a, b) => b[1] - a[1]);
  const lines = [
    '# প্রত্নালাপ (Pratnalap)',
    '',
    '> বাংলা ভাষায় ইতিহাস, প্রত্নতত্ত্ব, বিজ্ঞান, মহাকাশ অভিযান, যুদ্ধের নেপথ্য এবং অজানা বাংলাদেশের প্রামাণ্য গল্প ও বিশ্লেষণমূলক সম্পাদকীয় প্ল্যাটফর্ম।',
    '',
    '## Core Pages',
    `- [হোমপাতা](${BLOG_ORIGIN}/): সাম্প্রতিক ও নির্বাচিত ঐতিহাসিক নিবন্ধ`,
    `- [আমাদের সম্পর্কে](${BLOG_ORIGIN}/p/about.html): সম্পাদকীয় দর্শন ও প্রামাণ্যতা নীতি`,
    `- [সংশোধনী নীতিমালা](${BLOG_ORIGIN}/p/correction-policy.html): তথ্য যাচাই ও স্বচ্ছ সংশোধনী পদ্ধতি`,
    `- [টাইমলাইন](${BLOG_ORIGIN}/p/timeline.html): কালানুক্রমিক ইতিহাস`,
    `- [মানচিত্র](${BLOG_ORIGIN}/p/atlas.html): স্থানভিত্তিক ঐতিহাসিক মানচিত্র`,
    `- [তথ্যসূত্র](${BLOG_ORIGIN}/p/sources.html): প্রাথমিক ও মাধ্যমিক রেফারেন্স সূচি`,
    `- [শব্দকোষ](${BLOG_ORIGIN}/p/glossary.html): ঐতিহাসিক ও বৈজ্ঞানিক পরিভাষা`,
    '',
    '## Categories',
    ...topCats.map(([c, cnt]) => `- [${c}](${BLOG_ORIGIN}/search/label/${encodeURIComponent(c)}): ${cnt}টি নিবন্ধ`),
    '',
    '## Recent Articles',
    ...posts.slice(0, 40).map(p => `- [${p.title}](${p.url})${p.summary ? ': ' + p.summary.slice(0, 120) : ''}`)
  ];
  return lines.join('\n') + '\n';
}

async function pingIndexNow(posts) {
  if (!INDEXNOW_KEY || !INDEXNOW_HOST) {
    console.log('IndexNow skipped (set INDEXNOW_KEY and custom domain INDEXNOW_HOST to enable).');
    return;
  }
  const cutoff = Date.now() - 48 * 3600 * 1000;
  const recentUrls = posts
    .filter(p => p.url && Date.parse(p.updatedIso || p.publishedIso || '') >= cutoff)
    .map(p => p.url)
    .slice(0, 50);
  if (!recentUrls.length) {
    console.log('IndexNow: no newly updated posts in last 48h.');
    return;
  }
  const payload = {
    host: INDEXNOW_HOST,
    key: INDEXNOW_KEY,
    keyLocation: `https://${INDEXNOW_HOST}/${INDEXNOW_KEY}.txt`,
    urlList: recentUrls
  };
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload)
  });
  console.log(`IndexNow ping status: ${res.status} (${recentUrls.length} URLs)`);
}

async function main() {
  const posts = (BLOG_ID && BLOGGER_API_KEY) ? await fetchAllPostsViaApiV3() : await fetchAllPostsViaFeed();
  console.log(`Fetched ${posts.length} posts from ${BLOG_ORIGIN}`);

  const centralIndex = {
    v: 1,
    generatedAt: new Date().toISOString(),
    posts,
    glossary: [],
    collections: [],
    paths: [],
    teacherPacks: [],
    compare: [],
    quizPool: [],
    images: [],
    sourceDocs: [],
    corrections: []
  };

  // Preserve manually curated sections from existing pratnalap-index.json if present
  const idxPath = path.join(OUT_DIR, 'pratnalap-index.json');
  if (fs.existsSync(idxPath)) {
    try {
      const prev = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
      for (const k of ['glossary', 'collections', 'paths', 'teacherPacks', 'compare', 'quizPool', 'images', 'sourceDocs', 'corrections']) {
        if (Array.isArray(prev[k])) centralIndex[k] = prev[k];
      }
    } catch {}
  }

  const searchIndex = posts.map(p => ({
    t: p.title,
    u: p.url,
    i: p.img,
    c: p.labels,
    s: p.summary.slice(0, 120),
    ts: Date.parse(p.updatedIso || p.publishedIso || '') || 0
  }));

  fs.writeFileSync(idxPath, JSON.stringify(centralIndex, null, 2), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'search-index.json'), JSON.stringify(searchIndex), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'llms.txt'), buildLlmsTxt(posts), 'utf8');
  console.log('Wrote data/pratnalap-index.json, data/search-index.json, data/llms.txt');

  await pingIndexNow(posts);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
