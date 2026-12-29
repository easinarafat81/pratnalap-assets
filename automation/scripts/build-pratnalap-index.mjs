#!/usr/bin/env node
/**
 * Pratnalap Automation — Central Index, Full-Archive Search Index, llms.txt & Bing IndexNow
 * Pre-extracts timeline, eras, figures, places, sources, quotes, glossary, and reading paths
 * so all custom hub pages render in <15ms from a single cached CDN JSON with zero client DOMParser.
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

function decodeEntities(str) {
  return String(str || '')
    .replace(/&#(\d+);/g, (_, n) => {
      try { return String.fromCodePoint(parseInt(n, 10)); } catch { return ''; }
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      try { return String.fromCodePoint(parseInt(h, 16)); } catch { return ''; }
    })
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”')
    .replace(/&lsquo;/g, '‘')
    .replace(/&rsquo;/g, '’')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&middot;/g, '·')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function stripHtml(html) {
  return decodeEntities(
    String(html || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  ).replace(/\s+/g, ' ').trim();
}

function extractDpMeta(html) {
  const m = String(html || '').match(/<script[^>]*class=["'][^"']*dp-meta[^"']*["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!m) return {};
  try { return JSON.parse(m[1].trim()) || {}; } catch { return {}; }
}

function deriveEra(explicitEra, groupEra, eventStart) {
  if (explicitEra && String(explicitEra).trim()) return String(explicitEra).trim();
  if (groupEra && String(groupEra).trim()) return String(groupEra).trim();
  if (eventStart == null || !Number.isFinite(Number(eventStart))) return null;
  const y = Number(eventStart);
  if (y < 500) return 'প্রাচীন যুগ';
  if (y < 1500) return 'মধ্যযুগ';
  if (y < 1800) return 'ষোড়শ–অষ্টাদশ শতক';
  if (y < 1900) return 'ঊনবিংশ শতক';
  if (y < 2000) return 'বিংশ শতক';
  return 'একবিংশ শতক';
}

function normalizePeople(metaPeople, groupPeople) {
  const seen = new Set();
  const out = [];
  const pushName = (raw) => {
    const name = typeof raw === 'string' ? raw.trim() : (raw && typeof raw.name === 'string' ? raw.name.trim() : '');
    if (!name || name === '[object Object]' || seen.has(name)) return;
    seen.add(name);
    out.push(name);
  };
  if (Array.isArray(metaPeople)) metaPeople.forEach(pushName);
  if (Array.isArray(groupPeople)) groupPeople.forEach(pushName);
  return out;
}

const KNOWN_PLACE_COORDS = {
  'ঢাকা':[23.8103,90.4125],'পাহাড়পুর':[25.0311,88.9769],'সোমপুর মহাবিহার':[25.0311,88.9769],
  'ষাট গম্বুজ মসজিদ':[22.6744,89.7417],'বাগেরহাট':[22.6516,89.7859],'ময়নামতি':[23.4285,91.1369],
  'শালবন বিহার':[23.4265,91.1365],'মহেঞ্জোদারো':[27.3243,68.1357],'চুরুলিয়া':[23.7819,87.0985],
  'টেংরাটিলা':[25.0558,91.5761],'দোয়ারাবাজার':[25.0500,91.5667],'বঙ্গোপসাগর':[15.0000,88.0000],
  'রোম':[41.9028,12.4964],'প্যারিস':[48.8566,2.3522],'কেমব্রিজ':[52.2053,0.1218],
  'হার্ভার্ড':[42.3770,-71.1167],'বুদাপেস্ট':[47.4979,19.0402],'আইসল্যান্ড':[64.9631,-19.0208],
  'ক্রেমলিন':[55.7520,37.6175],'মেসিনা':[38.1938,15.5540],'রেজ্জো ক্যালাব্রিয়া':[38.1113,15.6473],
  'রশিদ':[31.4044,30.4164],'আন্দেস':[-13.1631,-72.5450],'জনস হপকিন্স হাসপাতাল':[39.2969,-76.5924],
  'পিটসবার্গ':[40.4406,-79.9959],'মারে হিল':[40.6845,-74.4013],'লঞ্চ কমপ্লেক্স ৩৯এ':[28.6084,-80.6043],
  'ল্যাংলি রিসার্চ সেন্টার':[37.0868,-76.3812],'পশ্চিম ফ্রন্ট':[50.0000,2.7500],
  'লালবাগ':[23.7189,90.3881],'পানাম নগর':[23.6552,90.6012],'মহাস্থানগড়':[24.9612,89.3426],
  'উয়ারী-বটেশ্বর':[24.0942,90.8225],'হিরোশিমা':[34.3853,132.4553],'আংকর ওয়াট':[13.4125,103.8670],
  'মাচু পিচু':[-13.1631,-72.5450],'পম্পেই':[40.7462,14.4989]
};
function normalizePlaces(metaPlaces, groupPlaces) {
  const byName = new Map();
  const add = (item) => {
    if (!item) return;
    const obj = typeof item === 'string' ? { name: item.trim() } : {
      name: String(item.name || '').trim(),
      modernName: item.modernName ? String(item.modernName).trim() : '',
      lat: item.lat != null && Number.isFinite(Number(item.lat)) ? Number(item.lat) : null,
      lng: item.lng != null && Number.isFinite(Number(item.lng)) ? Number(item.lng) : null,
      approxLocation: !!item.approxLocation
    };
    if (!obj.name) return; if (obj.lat == null && KNOWN_PLACE_COORDS[obj.name]) { obj.lat = KNOWN_PLACE_COORDS[obj.name][0]; obj.lng = KNOWN_PLACE_COORDS[obj.name][1]; }
    const prev = byName.get(obj.name);
    if (!prev) byName.set(obj.name, obj);
    else {
      if (prev.lat == null && obj.lat != null) { prev.lat = obj.lat; prev.lng = obj.lng; }
      if (!prev.modernName && obj.modernName) prev.modernName = obj.modernName;
    }
  };
  if (Array.isArray(metaPlaces)) metaPlaces.forEach(add);
  if (Array.isArray(groupPlaces)) groupPlaces.forEach(add);
  return [...byName.values()];
}

function extractSourcesFromHtml(html, metaSources) {
  const out = [];
  const seen = new Set();
  const add = (title, url = '', type = 'secondary') => {
    const clean = String(title || '').replace(/\s+/g, ' ').trim();
    if (!clean || clean.startsWith('{') || clean.length < 3) return;
    const key = clean.toLowerCase().slice(0, 120);
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ title: clean.slice(0, 260), url: url || '', type: type || 'secondary' });
  };
  if (Array.isArray(metaSources)) {
    for (const s of metaSources) {
      if (typeof s === 'string') add(s);
      else if (s && (s.title || s.name)) add(s.title || s.name, s.url || '', s.type || 'secondary');
    }
  }
  const srcBlocks = String(html || '').match(/<div[^>]*class=["'][^"']*dp-sources(?:-v2)?[^"']*["'][^>]*>[\s\S]*?<\/div>/gi) || [];
  for (const blk of srcBlocks) {
    const lis = blk.match(/<li[^>]*>[\s\S]*?<\/li>/gi) || [];
    for (const li of lis) {
      const aMatch = li.match(/<a[^>]+href=["'](https?:\/\/[^"']+)["'][^>]*>/i);
      add(stripHtml(li), aMatch ? aMatch[1] : '', 'secondary');
    }
  }
  return out;
}

function extractQuotesFromHtml(html, post) {
  const quotes = [];
  const re = /<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi;
  let m;
  while ((m = re.exec(String(html || ''))) !== null) {
    const inner = m[1];
    const citeMatch = inner.match(/<cite[^>]*>([\s\S]*?)<\/cite>/i);
    const cite = citeMatch ? stripHtml(citeMatch[1]) : '';
    const body = stripHtml(citeMatch ? inner.replace(citeMatch[0], '') : inner)
      .replace(/^[“"'\s]+|[”"'\s]+$/g, '').trim();
    if (body.length >= 18 && body.length <= 650) {
      quotes.push({
        text: body,
        cite,
        postTitle: post.title,
        postUrl: post.url,
        labels: post.labels
      });
    }
  }
  return quotes;
}

function extractGlossaryFromHtml(html, post) {
  const terms = [];
  const re = /<[^>]*class=["'][^"']*dp-glossary[^"']*["'][^>]*>([\s\S]*?)<\/[^>]+>/gi;
  let m;
  while ((m = re.exec(String(html || ''))) !== null) {
    const tag = m[0];
    const tipM = tag.match(/data-tip=["']([^"']+)["']/i);
    const term = stripHtml(m[1]);
    const def = tipM ? decodeEntities(tipM[1]).trim() : '';
    if (term && def && term.length <= 120) {
      terms.push({
        term,
        definition: def,
        postTitle: post.title,
        url: post.url
      });
    }
  }
  return terms;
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
    else if (t.indexOf(':') < 0) out.category.push(t);
  }
  return out;
}

function firstImage(html, thumb) {
  if (thumb) return thumb;
  const m = String(html || '').match(/<img[^>]+src=["']([^"']+)["']/i);
  return m ? m[1] : '';
}

function buildPostRecord(title, url, html, rawLabels, thumb, publishedIso, updatedIso) {
  const groups = splitLabels(rawLabels);
  const meta = extractDpMeta(html);
  const plain = stripHtml(html);
  let eventStart = meta.eventStart ?? null;
  if (eventStart == null) {
    for (const l of (rawLabels || [])) {
      const ym = String(l).match(/#year:(-?\d+)/);
      if (ym) { eventStart = parseInt(ym[1], 10); break; }
    }
  }
  const post = {
    title: String(title || '').trim(),
    url,
    labels: groups.category,
    era: deriveEra(meta.era, groups.era[0], eventStart),
    people: normalizePeople(meta.people, groups.people),
    places: normalizePlaces(meta.places, groups.places),
    series: meta.series || groups.series[0] || null,
    eventStart: eventStart != null && Number.isFinite(Number(eventStart)) ? Number(eventStart) : null,
    eventEnd: meta.eventEnd != null && Number.isFinite(Number(meta.eventEnd)) ? Number(meta.eventEnd) : null,
    eventMonthDay: meta.eventMonthDay || null,
    approx: !!meta.approx,
    evidenceLevel: meta.evidenceLevel || null,
    keyFacts: Array.isArray(meta.keyFacts) ? meta.keyFacts : [],
    sources: extractSourcesFromHtml(html, meta.sources),
    claims: Array.isArray(meta.claims) ? meta.claims : [],
    img: firstImage(html, thumb || ''),
    summary: plain.slice(0, 180),
    publishedIso: publishedIso || '',
    updatedIso: updatedIso || ''
  };
  return {
    post,
    quotes: extractQuotesFromHtml(html, post),
    glossary: extractGlossaryFromHtml(html, post)
  };
}

async function fetchAllPostsViaFeed() {
  const records = [];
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
      records.push(buildPostRecord(
        en.title?.$t || '', alt, html, rawLabels,
        en.media$thumbnail?.url || '', en.published?.$t || '', en.updated?.$t || ''
      ));
    }
    const total = parseInt(data?.feed?.openSearch$totalResults?.$t || '0', 10);
    start += entries.length;
    if (entries.length < 150 || (total && records.length >= total)) break;
  }
  return records;
}

async function fetchAllPostsViaApiV3() {
  const records = [];
  let pageToken = '';
  while (true) {
    const u = `https://www.googleapis.com/blogger/v3/blogs/${encodeURIComponent(BLOG_ID)}/posts?key=${encodeURIComponent(BLOGGER_API_KEY)}&maxResults=100&fetchImages=true` + (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '');
    const res = await fetch(u);
    if (!res.ok) throw new Error(`Blogger API v3 HTTP ${res.status}`);
    const data = await res.json();
    for (const p of (data.items || [])) {
      records.push(buildPostRecord(
        p.title || '', p.url || '', p.content || '', p.labels || [],
        p.images?.[0]?.url || '', p.published || '', p.updated || ''
      ));
    }
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }
  return records;
}

function buildAutoPaths(posts) {
  const byCat = new Map();
  for (const p of posts) {
    for (const c of (p.labels || [])) {
      if (!byCat.has(c)) byCat.set(c, []);
      byCat.get(c).push(p);
    }
  }
  return [...byCat.entries()]
    .filter(([, list]) => list.length >= 2)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([cat, list]) => {
      const ordered = list.slice().sort((a, b) => {
        if (a.eventStart != null && b.eventStart != null) return a.eventStart - b.eventStart;
        return String(a.publishedIso || '').localeCompare(String(b.publishedIso || ''));
      });
      return {
        id: 'cat-' + cat,
        title: cat,
        intro: `‘${cat}’ বিভাগের নির্বাচিত প্রামাণ্য গল্পগুলো ধারাবাহিক ক্রমে পড়ুন।`,
        items: ordered.map(p => ({ title: p.title, url: p.url, eventStart: p.eventStart }))
      };
    });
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
    '> বাংলা ভাষায় ইতিহাস, প্রত্নতত্ত্ব, বিজ্ঞান, মহাকাশ অভিযান, যুদ্ধের নেপথ্য এবং অজানা বাংলাদেশের প্রামাণ্য গল্প ও বিশ্লেষণমূলক সম্পাদকীয় প্ল্যাটফর্ম। সম্পাদক: Easin Arafat।',
    '',
    '## Editorial & Policy Pages',
    `- [হোমপাতা](${BLOG_ORIGIN}/): সাম্প্রতিক ও নির্বাচিত ঐতিহাসিক নিবন্ধ`,
    `- [আমাদের সম্পর্কে](${BLOG_ORIGIN}/p/about.html): সম্পাদকীয় দর্শন, তথ্য যাচাই ও প্রামাণ্যতা নীতি`,
    `- [লেখক পরিচিতি](${BLOG_ORIGIN}/p/author.html): লেখক ও সম্পাদক Easin Arafat-এর পরিচিতি`,
    `- [আড্ডার বন্ধুরা](${BLOG_ORIGIN}/p/addar-bondhura.html): প্রত্নালাপের গল্প বলার সাত চরিত্রের পরিচিতি`,
    `- [যোগাযোগ](${BLOG_ORIGIN}/p/contact.html): সংশোধনী, পরামর্শ ও সম্পাদকীয় যোগাযোগ`,
    `- [সংশোধনী নীতিমালা](${BLOG_ORIGIN}/p/correction-policy.html): তথ্য যাচাই ও স্বচ্ছ সংশোধনী পদ্ধতি`,
    `- [গোপনীয়তা নীতি](${BLOG_ORIGIN}/p/privacy-policy.html): পাঠকের গোপনীয়তা ও ব্রাউজার স্টোরেজ নীতি`,
    `- [ব্যবহারের শর্তাবলি](${BLOG_ORIGIN}/p/terms-and-conditions.html): কপিরাইট ও ব্যবহারের শর্ত`,
    `- [দাবিত্যাগ](${BLOG_ORIGIN}/p/disclaimer.html): ঐতিহাসিক ও বৈজ্ঞানিক তথ্যসূত্রের সীমাবদ্ধতা`,
    '',
    '## Interactive Research Hubs & Archives',
    `- [ঐতিহাসিক টাইমলাইন](${BLOG_ORIGIN}/p/timeline.html): কালানুক্রমিক ইতিহাস ও শতাব্দীভিত্তিক ঘটনাপঞ্জি`,
    `- [সভ্যতা ও যুগ](${BLOG_ORIGIN}/p/eras.html): প্রাচীন যুগ থেকে সমকালীন ইতিহাস`,
    `- [ঐতিহাসিক ব্যক্তিত্ব](${BLOG_ORIGIN}/p/figures.html): ইতিহাস ও বিজ্ঞানের বিস্মৃত ও গুরুত্বপূর্ণ মানুষ`,
    `- [ঐতিহাসিক মানচিত্র](${BLOG_ORIGIN}/p/atlas.html): স্থান ও স্থানাঙ্কভিত্তিক ঐতিহাসিক মানচিত্র`,
    `- [ঐতিহাসিক শব্দকোষ](${BLOG_ORIGIN}/p/glossary.html): ঐতিহাসিক ও বৈজ্ঞানিক পরিভাষার বাংলা ব্যাখ্যা`,
    `- [তথ্যসূত্র ও আর্কাইভ](${BLOG_ORIGIN}/p/sources.html): প্রাথমিক ও মাধ্যমিক রেফারেন্স গ্রন্থপঞ্জি`,
    `- [ঐতিহাসিক পাঠক্রম](${BLOG_ORIGIN}/p/paths.html): বিষয়ভিত্তিক ধারাবাহিক পাঠতালিকা`,
    `- [ঐতিহাসিক উক্তি সংগ্রহ](${BLOG_ORIGIN}/p/quotes.html): প্রামাণ্য উক্তি ও মূল প্রবন্ধের সূত্র`,
    `- [সাম্প্রতিক হালনাগাদ](${BLOG_ORIGIN}/p/updates.html): নতুন প্রকাশিত ও পরিমার্জিত নিবন্ধের তালিকা`,
    `- [ইতিহাস কুইজ](${BLOG_ORIGIN}/p/quiz.html): ব্যাখ্যা ও সূত্রসহ ইন্টারেক্টিভ ইতিহাস কুইজ`,
    `- [সম্পূর্ণ সাইটম্যাপ](${BLOG_ORIGIN}/p/sitemap.html): সকল নিবন্ধ ও বিভাগের পূর্ণাঙ্গ সূচি`,
    '',
    '## Categories',
    ...topCats.map(([c, cnt]) => `- [${c}](${BLOG_ORIGIN}/search/label/${encodeURIComponent(c)}): ${cnt}টি নিবন্ধ`),
    '',
    '## Recent Articles',
    ...posts.slice(0, 50).map(p => `- [${p.title}](${p.url})${p.summary ? ': ' + p.summary.slice(0, 120) : ''}`)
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
  const records = (BLOG_ID && BLOGGER_API_KEY) ? await fetchAllPostsViaApiV3() : await fetchAllPostsViaFeed();
  const posts = records.map(r => r.post);
  console.log(`Fetched ${posts.length} posts from ${BLOG_ORIGIN}`);

  // Deduplicate extracted quotes & glossary terms
  const quoteSeen = new Set();
  const quotes = [];
  for (const r of records) {
    for (const q of r.quotes) {
      const k = q.text.slice(0, 80);
      if (!quoteSeen.has(k)) { quoteSeen.add(k); quotes.push(q); }
    }
  }

  const glossSeen = new Set();
  const glossary = [];
  for (const r of records) {
    for (const g of r.glossary) {
      const k = g.term.toLowerCase();
      if (!glossSeen.has(k)) { glossSeen.add(k); glossary.push(g); }
    }
  }
  glossary.sort((a, b) => a.term.localeCompare(b.term, 'bn'));

  const centralIndex = {
    v: 1,
    generatedAt: new Date().toISOString(),
    posts,
    quotes,
    glossary,
    collections: [],
    paths: buildAutoPaths(posts),
    teacherPacks: [],
    compare: [],
    quizPool: [],
    images: [],
    sourceDocs: [],
    corrections: []
  };

  // Preserve manually curated entries from existing pratnalap-index.json if present
  const idxPath = path.join(OUT_DIR, 'pratnalap-index.json');
  if (fs.existsSync(idxPath)) {
    try {
      const prev = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
      for (const k of ['collections', 'teacherPacks', 'compare', 'quizPool', 'images', 'sourceDocs', 'corrections']) {
        if (Array.isArray(prev[k]) && prev[k].length) centralIndex[k] = prev[k];
      }
      if (Array.isArray(prev.glossary) && prev.glossary.length > glossary.length) {
        const merged = new Map(glossary.map(x => [x.term.toLowerCase(), x]));
        for (const item of prev.glossary) {
          if (item && item.term && !merged.has(item.term.toLowerCase())) merged.set(item.term.toLowerCase(), item);
        }
        centralIndex.glossary = [...merged.values()].sort((a, b) => a.term.localeCompare(b.term, 'bn'));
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
  console.log(`Wrote pratnalap-index.json (${posts.length} posts, ${quotes.length} quotes, ${centralIndex.glossary.length} glossary, ${centralIndex.paths.length} paths), search-index.json, llms.txt`);

  await pingIndexNow(posts);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
