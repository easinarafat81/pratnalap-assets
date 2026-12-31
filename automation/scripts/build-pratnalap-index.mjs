#!/usr/bin/env node
/**
 * Pratnalap Automation — Central Index (All Posts), Smart Search Index,
 * llms.txt, Automated Editorial Quality Linter & Bing IndexNow
 * Pre-extracts timeline, eras, figures, places, sources, quotes, glossary,
 * reading paths, comparison pairs, and on-this-day dates so all hub pages
 * render in <15ms from a single cached CDN JSON with zero client DOMParser.
 * Zero external npm dependencies (Node.js 20+ native fetch).
 */
import fs from 'node:fs';
import path from 'node:path';

const BLOG_ORIGIN = (process.env.BLOG_ORIGIN || 'https://pratnalap.blogspot.com').replace(/\/$/, '');
const BLOG_ID = (process.env.BLOG_ID || '').trim();
const BLOGGER_API_KEY = (process.env.BLOGGER_API_KEY || '').trim();
const INDEXNOW_KEY = (process.env.INDEXNOW_KEY || '').trim();
const INDEXNOW_HOST = (process.env.INDEXNOW_HOST || '').trim();
const TG_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
const TG_CHAT = (process.env.TELEGRAM_CHAT_ID || '').trim();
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

const ADDA_SPEAKER_RE = /^\s*(?:নিরব|শাহিন|মোহন|ইলিয়াস|ইলিয়াস|জহির|হাসান|জিসান)\s*[:：]\s*/;
const ADDA_SPEAKER_CAPTURE_RE = /^\s*(নিরব|শাহিন|মোহন|ইলিয়াস|ইলিয়াস|জহির|হাসান|জিসান)\s*[:：]\s*([\s\S]+)$/;
const CAPTION_LEAK_RE = /(?:ছবি|চিত্র|তথ্যচিত্র|আলোকচিত্র|ফটো|Image|Photo|Credit)\s*[:：]|Wikimedia\s+Commons|Public\s+Domain|পাবলিক\s+ডোমেইন|CC\s+BY(?:-SA)?(?:\s*[0-9.]+)?|CC0|মার্কিন\s+ফেডারেল\s+সরকারের\s+কাজ/i;

function trimClean(str, max) {
  const t = String(str || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const pIdx = Math.max(cut.lastIndexOf('।'), cut.lastIndexOf('?'), cut.lastIndexOf('!'));
  if (pIdx > max * 0.45) return cut.slice(0, pIdx + 1).trim();
  const spIdx = cut.lastIndexOf(' ');
  return (spIdx > max * 0.5 ? cut.slice(0, spIdx) : cut).trim() + '…';
}

function extractAddaInfo(html) {
  const stripped = String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<blockquote[\s\S]*?<\/blockquote>/gi, ' ');
  const paraMatches = stripped.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) || [];
  const speakers = {};
  const teaser = [];
  for (const rawP of paraMatches) {
    const txt = stripHtml(rawP);
    if (!txt) continue;
    const m = txt.match(ADDA_SPEAKER_CAPTURE_RE);
    if (!m) continue;
    const spk = m[1] === 'ইলিয়াস' ? 'ইলিয়াস' : m[1];
    const line = m[2].replace(/\s+/g, ' ').trim();
    if (!line || line.length < 12) continue;
    speakers[spk] = (speakers[spk] || 0) + 1;
    if (teaser.length < 2 && line.length >= 16) {
      if (!teaser.length || teaser[0].s !== spk) {
        teaser.push({ s: spk, t: trimClean(line, 108) });
      }
    }
  }
  return { speakers, teaser };
}

function buildCleanSummary(html, meta) {
  if (meta && typeof meta.summary === 'string' && meta.summary.trim().length >= 30) {
    return trimClean(decodeEntities(meta.summary), 185);
  }
  const stripped = String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<figure[\s\S]*?<\/figure>/gi, ' ')
    .replace(/<figcaption[\s\S]*?<\/figcaption>/gi, ' ')
    .replace(/<table[^>]*tr-caption[^>]*>[\s\S]*?<\/table>/gi, ' ')
    .replace(/<(?:p|div|span|td)[^>]*class=["'][^"']*(?:caption|dp-sources|dp-keyfacts)[^"']*["'][^>]*>[\s\S]*?<\/(?:p|div|span|td)>/gi, ' ');

  // Extract individual paragraphs so we can skip captions and pure Adda greetings
  const paraMatches = stripped.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) || [];
  let narrativeCandidate = '';
  let dialogueCandidate = '';
  for (const rawP of paraMatches) {
    let txt = stripHtml(rawP);
    if (!txt || txt.length < 35) continue;
    if (CAPTION_LEAK_RE.test(txt)) continue;
    if (ADDA_SPEAKER_RE.test(txt)) {
      const noSpk = txt.replace(ADDA_SPEAKER_RE, '').trim();
      if (!dialogueCandidate && noSpk.length >= 40) dialogueCandidate = noSpk;
      continue;
    }
    narrativeCandidate = txt;
    break;
  }
  if (narrativeCandidate) return trimClean(narrativeCandidate, 185);
  if (meta && Array.isArray(meta.keyFacts) && meta.keyFacts.length) {
    const kf = decodeEntities(String(meta.keyFacts[0] || '')).replace(/\s+/g, ' ').trim();
    if (kf.length >= 30) return trimClean(kf, 185);
  }
  if (dialogueCandidate) return trimClean(dialogueCandidate, 185);

  // Final sentence-level fallback scrubbing caption credits & Adda speaker prefix
  let fallback = stripHtml(stripped).replace(/^https?:\/\/\S+\s*/g, '');
  const sents = fallback.match(/(?:[^।.!?\n]|\.(?!\s|$))+(?:[।.!?]+|\n|$)\s*/g) || [];
  if (sents.length) {
    const cleanSents = sents.filter(s => !CAPTION_LEAK_RE.test(s));
    if (cleanSents.length) fallback = cleanSents.join('').trim();
  }
  fallback = fallback.replace(ADDA_SPEAKER_RE, '').replace(/\s+/g, ' ').trim();
  return trimClean(fallback, 185);
}

function bnDigitsToEn(s) {
  const map = { '০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9' };
  return String(s || '').replace(/[০-৯]/g, d => map[d] || d);
}

function extractDpMeta(html) {
  const m = String(html || '').match(/<script[^>]*class=["'][^"']*dp-meta[^"']*["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!m) return {};
  try { return JSON.parse(m[1].trim()) || {}; } catch { return {}; }
}

const ERA_SPELLING_MAP = {
  'উনবিংশ শতক': 'ঊনবিংশ শতক',
  'উনিশ শতক': 'ঊনবিংশ শতক',
  'বিশ শতক': 'বিংশ শতক',
  'একুশ শতক': 'একবিংশ শতক'
};

function normalizeEraName(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  return ERA_SPELLING_MAP[s] || s;
}

function deriveEra(explicitEra, groupEra, eventStart) {
  const e1 = normalizeEraName(explicitEra);
  if (e1) return e1;
  const e2 = normalizeEraName(groupEra);
  if (e2) return e2;
  if (eventStart == null || !Number.isFinite(Number(eventStart))) return null;
  const y = Number(eventStart);
  if (y < 500) return 'প্রাচীন যুগ';
  if (y < 1500) return 'মধ্যযুগ';
  if (y < 1800) return 'ষোড়শ–অষ্টাদশ শতক';
  if (y < 1900) return 'ঊনবিংশ শতক';
  if (y < 2000) return 'বিংশ শতক';
  return 'একবিংশ শতক';
}

const BN_MONTH_MAP = {
  'জানুয়ারি': '01', 'জানুয়ারি': '01',
  'ফেব্রুয়ারি': '02', 'ফেব্রুয়ারি': '02',
  'মার্চ': '03',
  'এপ্রিল': '04',
  'মে': '05',
  'জুন': '06',
  'জুলাই': '07',
  'আগস্ট': '08',
  'সেপ্টেম্বর': '09',
  'অক্টোবর': '10',
  'নভেম্বর': '11',
  'ডিসেম্বর': '12'
};
const BN_MONTH_RE = new RegExp(`([০-৯\\d]{1,2})\\s+(${Object.keys(BN_MONTH_MAP).join('|')})`);

function extractMonthDay(explicitMd, title, plain) {
  if (explicitMd && /^\d{2}-\d{2}$/.test(String(explicitMd).trim())) {
    return String(explicitMd).trim();
  }
  const probe = `${title || ''} ${(plain || '').slice(0, 650)}`;
  const m = probe.match(BN_MONTH_RE);
  if (!m) return null;
  const dayNum = parseInt(bnDigitsToEn(m[1]), 10);
  const mon = BN_MONTH_MAP[m[2]];
  if (!mon || !Number.isFinite(dayNum) || dayNum < 1 || dayNum > 31) return null;
  return `${mon}-${String(dayNum).padStart(2, '0')}`;
}

function cleanPersonName(raw) {
  const s = typeof raw === 'string' ? raw : (raw && typeof raw.name === 'string' ? raw.name : '');
  return decodeEntities(s).replace(/^[:;,\-\u2013\u2014\s]+/, '').replace(/\s+/g, ' ').trim();
}

function normalizePeople(metaPeople, groupPeople) {
  const seen = new Set();
  const out = [];
  const pushName = (raw) => {
    const name = cleanPersonName(raw);
    if (!name || name === '[object Object]' || seen.has(name)) return;
    seen.add(name);
    out.push(name);
  };
  if (Array.isArray(metaPeople)) metaPeople.forEach(pushName);
  if (Array.isArray(groupPeople)) groupPeople.forEach(pushName);
  return out;
}

const KNOWN_PLACE_COORDS = {
  // Bangladesh & South Asia
  'ঢাকা': [23.8103, 90.4125],
  'আরমানিটোলা': [23.7136, 90.4024],
  'রমনা রেসকোর্স': [23.7330, 90.3983],
  'রমনা রেসকোর্স ময়দান': [23.7330, 90.3983],
  'প্রেসিডেন্ট হাউজ': [23.7261, 90.4182],
  'লালবাগ': [23.7189, 90.3881],
  'লালবাগ কেল্লা': [23.7189, 90.3881],
  'সোনারগাঁও': [23.6500, 90.6000],
  'পানাম নগর': [23.6552, 90.6012],
  'নরসিংদী': [23.9229, 90.7177],
  'উয়ারী-বটেশ্বর': [24.0942, 90.8225],
  'পাহাড়পুর': [25.0311, 88.9769],
  'সোমপুর মহাবিহার': [25.0311, 88.9769],
  'মহাস্থানগড়': [24.9612, 89.3426],
  'ষাট গম্বুজ মসজিদ': [22.6744, 89.7417],
  'বাগেরহাট': [22.6516, 89.7859],
  'ময়নামতি': [23.4285, 91.1369],
  'শালবন বিহার': [23.4265, 91.1365],
  'টেংরাটিলা': [25.0558, 91.5761],
  'দোয়ারাবাজার': [25.0500, 91.5667],
  'সিলেট': [24.8949, 91.8687],
  'চট্টগ্রাম': [22.3569, 91.7832],
  'কালুরঘাট': [22.3965, 91.8891],
  'কুষ্টিয়া': [23.9013, 89.1205],
  'জগতি স্টেশন': [23.9050, 89.0919],
  'ধনবাড়ী': [24.6797, 89.9497],
  'রৌমারী': [25.5656, 89.8475],
  'বাংলা প্রদেশ': [23.8103, 90.4125],
  'বাংলা প্রেসিডেন্সি': [22.5726, 88.3639],
  'বঙ্গোপসাগর': [15.0000, 88.0000],
  'কলকাতা': [22.5726, 88.3639],
  'চুরুলিয়া': [23.7819, 87.0985],
  'ভারত': [20.5937, 78.9629],
  'আন্দামান': [11.7401, 92.6586],
  'সেলুলার জেল': [11.6742, 92.7481],
  'আরাকান': [20.1462, 92.8984],
  'মহেঞ্জোদারো': [27.3243, 68.1357],
  // Asia & Middle East & Africa
  'হিরোশিমা': [34.3853, 132.4553],
  'আংকর ওয়াট': [13.4125, 103.8670],
  'আঙ্কর ভাট': [13.4125, 103.8670],
  'রশিদ': [31.4044, 30.4164],
  'টুঙ্গুসকা': [60.8858, 101.8940],
  // Europe
  'রোম': [41.9028, 12.4964],
  'ভ্যাটিকান': [41.9029, 12.4534],
  'পম্পেই': [40.7462, 14.4989],
  'ভিসুভিয়াস': [40.8224, 14.4289],
  'ব্লেচলি পার্ক': [51.9977, -0.7407],
  'মেসিনা': [38.1938, 15.5540],
  'রেজ্জো ক্যালাব্রিয়া': [38.1113, 15.6473],
  'সিসিলি': [37.5999, 14.0154],
  'অ্যান্টিকিথেরা': [35.8620, 23.3075],
  'প্যারিস': [48.8566, 2.3522],
  'পশ্চিম ফ্রন্ট': [50.0000, 2.7500],
  'কেমব্রিজ': [52.2053, 0.1218],
  'অক্সফোর্ড': [51.7520, -1.2577],
  'উলসথর্প': [52.8090, -0.6296],
  'বুদাপেস্ট': [47.4979, 19.0402],
  'আইসল্যান্ড': [64.9631, -19.0208],
  'ক্রেমলিন': [55.7520, 37.6175],
  'হুয়েলভা': [37.2614, -6.9447],
  'আজোরস': [37.7412, -25.6756],
  // Americas
  'হার্ভার্ড': [42.3770, -71.1167],
  'অরেঞ্জ': [40.7706, -74.2326],      // Orange, NJ (U.S. Radium Corp - Radium Girls)
  'অরেঞ্জ (নিউ জার্সি)': [40.7706, -74.2326],
  'অটোয়া': [41.3456, -88.8426],      // Ottawa, IL (Radium Dial Co - Radium Girls)
  'অটোয়া (ইলিনয়েস)': [41.3456, -88.8426],
  'কেপ কেনেডি': [28.5729, -80.6490],
  'মারে হিল': [40.6845, -74.4013],
  'পিটসবার্গ': [40.4406, -79.9959],
  'জনস হপকিন্স হাসপাতাল': [39.2969, -76.5924],
  'ল্যাংলি রিসার্চ সেন্টার': [37.0868, -76.3812],
  'লঞ্চ কমপ্লেক্স ৩৯এ': [28.6084, -80.6043],
  'লস আলামোস': [35.8800, -106.3031],
  'আন্দেস': [-13.1631, -72.5450],
  'মাচু পিচু': [-13.1631, -72.5450],
  'সান্তোস': [-23.9608, -46.3336]
};

// Extraterrestrial places intentionally excluded from Earth Atlas pins
const NON_EARTH_PLACES = new Set(['ভন কারমান গর্ত']);

function normalizePlaces(metaPlaces, groupPlaces) {
  const byName = new Map();
  const add = (item) => {
    if (!item) return;
    const rawName = typeof item === 'string' ? item : String(item.name || '');
    const cleanName = decodeEntities(rawName).replace(/^[:;\-\s]+/, '').trim();
    if (!cleanName) return;
    const obj = typeof item === 'string' ? { name: cleanName, modernName: '', lat: null, lng: null, approxLocation: false } : {
      name: cleanName,
      modernName: item.modernName ? String(item.modernName).trim() : '',
      lat: item.lat != null && Number.isFinite(Number(item.lat)) ? Number(item.lat) : null,
      lng: item.lng != null && Number.isFinite(Number(item.lng)) ? Number(item.lng) : null,
      approxLocation: !!item.approxLocation
    };
    if (obj.lat == null && KNOWN_PLACE_COORDS[obj.name]) {
      obj.lat = KNOWN_PLACE_COORDS[obj.name][0];
      obj.lng = KNOWN_PLACE_COORDS[obj.name][1];
    }
    if (NON_EARTH_PLACES.has(obj.name)) {
      obj.extraterrestrial = true;
    }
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

function extractBalancedBlocks(html, classRe) {
  const str = String(html || '');
  const out = [];
  const openRe = new RegExp(`<div\\b[^>]*class=["'][^"']*${classRe}[^"']*["'][^>]*>`, 'gi');
  let m;
  while ((m = openRe.exec(str)) !== null) {
    let depth = 1;
    let pos = m.index + m[0].length;
    const tagRe = /<\/?div\b[^>]*>/gi;
    tagRe.lastIndex = pos;
    let tm;
    while ((tm = tagRe.exec(str)) !== null) {
      if (tm[0].startsWith('</')) depth--;
      else depth++;
      if (depth === 0) {
        out.push(str.slice(m.index, tm.index + tm[0].length));
        openRe.lastIndex = tm.index + tm[0].length;
        break;
      }
    }
  }
  return out;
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
  const srcBlocks = extractBalancedBlocks(html, 'dp-sources(?:-v2)?');
  for (const blk of srcBlocks) {
    const lis = blk.match(/<li[^>]*>[\s\S]*?<\/li>/gi) || [];
    for (const li of lis) {
      const aMatch = li.match(/<a[^>]+href=["'](https?:\/\/[^"']+)["'][^>]*>/i);
      add(stripHtml(li), aMatch ? aMatch[1] : '', 'secondary');
    }
  }
  // Also extract references from <h2/h3>সূত্র / তথ্যসূত্র</h2/h3> followed by <ol>/<ul> (early Pratnalap posts)
  const headingListRe = /<h[23][^>]*>[\s\S]*?(?:তথ্যসূত্র|সূত্র|রেফারেন্স)[\s\S]*?<\/h[23]>\s*<(?:ol|ul)\b[^>]*>([\s\S]*?)<\/(?:ol|ul)>/gi;
  let hm;
  while ((hm = headingListRe.exec(String(html || ''))) !== null) {
    const lis = hm[1].match(/<li[^>]*>[\s\S]*?<\/li>/gi) || [];
    for (const li of lis) {
      const aMatch = li.match(/<a[^>]+href=["'](https?:\/\/[^"']+)["'][^>]*>/i);
      add(stripHtml(li), aMatch ? aMatch[1] : '', 'secondary');
    }
  }
  return out;
}

function extractFallbackYear(title, plain) {
  const probe = `${title || ''} ${(plain || '').slice(0, 900)}`;
  // 1. BCE years: খ্রিস্টপূর্ব ২৬০০ / খ্রি.পূ. ৪৫০
  const bce = probe.match(/খ্রি(?:স্টপূর্ব|\.পূ\.)\s*([০-৯\d]{2,4})/);
  if (bce) {
    const n = parseInt(bnDigitsToEn(bce[1]), 10);
    if (Number.isFinite(n) && n >= 1 && n <= 10000) return -n;
  }
  // 2. Explicit CE year with context or 4-digit year in 1000..2026
  const ce = probe.match(/(?:^|[^\d০-৯])([১][০-৯]{3}|[২][০][০-২][০-৯]|1\d{3}|20[0-2]\d)(?:\s*(?:সাল|সালে|সালের|খ্রিস্টাব্দ|খ্রি\.|–|-|—|\s|,|।|\)))/);
  if (ce) {
    const n = parseInt(bnDigitsToEn(ce[1]), 10);
    if (Number.isFinite(n) && n >= 1000 && n <= 2026) return n;
  }
  return null;
}

function extractKeyFactsFromHtml(html, meta) {
  const out = [];
  const seen = new Set();
  const push = (t) => {
    const c = decodeEntities(String(t || '')).replace(/\s+/g, ' ').trim();
    if (c.length >= 16 && !CAPTION_LEAK_RE.test(c) && !ADDA_SPEAKER_RE.test(c) && !seen.has(c)) {
      seen.add(c);
      out.push(c.slice(0, 220));
    }
  };
  if (meta && Array.isArray(meta.keyFacts)) meta.keyFacts.forEach(push);
  // Balanced div/aside/section .dp-keyfacts extraction
  const kfBlocks = extractBalancedBlocks(html, 'dp-keyfacts');
  const asideKf = String(html || '').match(/<(?:aside|section)[^>]*class=["'][^"']*dp-keyfacts[^"']*["'][^>]*>[\s\S]*?<\/(?:aside|section)>/gi) || [];
  for (const b of [...kfBlocks, ...asideKf]) {
    const lis = b.match(/<li[^>]*>[\s\S]*?<\/li>/gi) || [];
    lis.forEach(li => push(stripHtml(li)));
  }
  // Structured dp-meta claims
  if (out.length < 4 && meta && Array.isArray(meta.claims)) {
    for (const cl of meta.claims) {
      const txt = typeof cl === 'string' ? cl : (cl && (cl.claim || cl.fact || cl.text || cl.statement));
      if (txt) push(txt);
      if (out.length >= 5) break;
    }
  }
  // Highlighted sentences (<mark class="dp-hl">) & myth-reality facts
  if (out.length < 4) {
    const marks = String(html || '').match(/<p\b[^>]*>[\s\S]*?<mark[^>]*class=["'][^"']*dp-hl[^"']*["'][^>]*>[\s\S]*?<\/p>/gi) || [];
    for (const mp of marks) {
      const cleanP = stripHtml(mp);
      const firstSent = (cleanP.match(/[^।!?]+[।!?]?/) || [cleanP])[0].trim();
      if (firstSent.length >= 24 && firstSent.length <= 210) push(firstSent);
      if (out.length >= 5) break;
    }
  }
  // Fallback: top concise narrative sentences from body
  if (out.length < 3) {
    const cleanBody = String(html || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<figure[\s\S]*?<\/figure>/gi, ' ')
      .replace(/<div[^>]*class=["'][^"']*(?:dp-sources|dp-quiz)[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, ' ');
    const paras = cleanBody.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) || [];
    const ADDA_SCENE_RE = /(?:চায়ের দোকানে|চায়ের দোকানে|আড্ডায়|আড্ডায়|বলল,|বলল—|হাসল,|জিজ্ঞেস করল|মাথা নাড়ল|কাপ নামিয়ে|টেবিলে রেখে)/;
    for (const rp of paras) {
      const txt = stripHtml(rp);
      if (txt.length < 40 || CAPTION_LEAK_RE.test(txt) || ADDA_SPEAKER_RE.test(txt) || ADDA_SCENE_RE.test(txt)) continue;
      const firstSent = (txt.match(/[^।!?]+[।!?]?/) || [txt])[0].trim();
      if (firstSent.length >= 28 && firstSent.length <= 210 && !ADDA_SCENE_RE.test(firstSent)) push(firstSent);
      if (out.length >= 4) break;
    }
  }
  return out.slice(0, 6);
}

function extractQuizFromHtml(html, post) {
  const quizBlocks = extractBalancedBlocks(html, 'dp-quiz\\b');
  const out = [];
  const seenQ = new Set();
  for (const qb of quizBlocks) {
    const qItems = extractBalancedBlocks(qb, 'dp-quiz-q\\b');
    for (const qi of qItems) {
      const qm = qi.match(/<p[^>]*class=["'][^"']*dp-quiz-q-text[^"']*["'][^>]*>([\s\S]*?)<\/p>/i);
      if (!qm) continue;
      const qText = stripHtml(qm[1]).replace(/^[০-৯\d]+[\.\)\-–:\s]+/, '').trim();
      if (!qText || qText.length < 10 || seenQ.has(qText)) continue;
      const opts = [];
      let answerIdx = -1;
      const optRe = /<button\b([^>]*)>([\s\S]*?)<\/button>/gi;
      let om;
      while ((om = optRe.exec(qi)) !== null) {
        const attrs = om[1] || '';
        if (!/dp-quiz-opt\b/i.test(attrs)) continue;
        const rawOpt = om[2].replace(/<span[^>]*class=["'][^"']*dp-quiz-opt-key[^"']*["'][^>]*>[\s\S]*?<\/span>/gi, '');
        const optTxt = stripHtml(rawOpt);
        if (!optTxt) continue;
        if (/data-correct=["'](?:true|1)["']/i.test(attrs)) answerIdx = opts.length;
        opts.push(optTxt);
      }
      if (opts.length < 2 || answerIdx < 0) continue;
      const expM = qi.match(/<div[^>]*class=["'][^"']*dp-quiz-explain[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
      const explain = expM ? stripHtml(expM[1]).replace(/^ব্যাখ্যা\s*[:：]\s*/, '').trim() : '';
      seenQ.add(qText);
      out.push({
        q: qText,
        opts,
        ans: answerIdx,
        explain: explain.slice(0, 260),
        cat: (post.labels && post.labels[0]) || 'ইতিহাস',
        postTitle: post.title,
        postUrl: post.url,
        era: post.era || ''
      });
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

const KNOWN_UNPREFIXED_PEOPLE = new Set(['ফ্র্যাংক বোরম্যান', 'জিম লাভেল']);
const PFX_ERA = 'যুগ:';
const PFX_PERSON = 'ব্যক্তি:';
const PFX_PLACE = 'স্থান:';
const PFX_SERIES = 'সিরিজ:';

function splitLabels(labels) {
  const out = { category: [], era: [], people: [], places: [], series: [] };
  for (const raw of (labels || [])) {
    const t = decodeEntities(String(raw || '')).trim();
    if (!t || t.startsWith('#')) continue;
    if (t.startsWith(PFX_ERA)) {
      const v = normalizeEraName(t.slice(PFX_ERA.length).trim());
      if (v) out.era.push(v);
    } else if (t.startsWith(PFX_PERSON)) {
      const v = cleanPersonName(t.slice(PFX_PERSON.length));
      if (v) out.people.push(v);
    } else if (t.startsWith(PFX_PLACE)) {
      const v = t.slice(PFX_PLACE.length).replace(/^[:;\-\s]+/, '').trim();
      if (v) out.places.push(v);
    } else if (t.startsWith(PFX_SERIES)) {
      const v = t.slice(PFX_SERIES.length).replace(/^[:;\-\s]+/, '').trim();
      if (v) out.series.push(v);
    } else if (KNOWN_UNPREFIXED_PEOPLE.has(t)) {
      out.people.push(t);
    } else if (t.indexOf(':') < 0) {
      out.category.push(t);
    }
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
  const wordCount = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  let eventStart = meta.eventStart ?? null;
  if (eventStart == null) {
    for (const l of (rawLabels || [])) {
      const ym = String(l).match(/#year:(-?\d+)/);
      if (ym) { eventStart = parseInt(ym[1], 10); break; }
    }
  }
  const cleanTitle = decodeEntities(String(title || '')).trim();
  if (eventStart == null) {
    eventStart = extractFallbackYear(cleanTitle, plain);
  }
  const sources = extractSourcesFromHtml(html, meta.sources);
  const keyFacts = extractKeyFactsFromHtml(html, meta);
  const addaInfo = extractAddaInfo(html);
  const cleanClaims = Array.isArray(meta.claims)
    ? meta.claims.filter(c => c && c.claim && c.verdict).map(c => ({
        claim: decodeEntities(c.claim).replace(/\s+/g, ' ').trim(),
        verdict: decodeEntities(c.verdict).replace(/\s+/g, ' ').trim()
      }))
    : [];
  const hasFaq = /dp-faq|<details/i.test(String(html || ''));
  const hasMeta = /class=["'][^"']*dp-meta/i.test(String(html || ''));

  const post = {
    title: cleanTitle,
    url,
    labels: groups.category,
    era: deriveEra(meta.era, groups.era[0], eventStart),
    people: normalizePeople(meta.people, groups.people),
    places: normalizePlaces(meta.places, groups.places),
    series: meta.series || groups.series[0] || null,
    eventStart: eventStart != null && Number.isFinite(Number(eventStart)) ? Number(eventStart) : null,
    eventEnd: meta.eventEnd != null && Number.isFinite(Number(meta.eventEnd)) ? Number(meta.eventEnd) : null,
    eventMonthDay: extractMonthDay(meta.eventMonthDay, cleanTitle, plain),
    approx: !!meta.approx,
    evidenceLevel: meta.evidenceLevel || null,
    keyFacts,
    sources,
    claims: cleanClaims,
    addaTeaser: addaInfo.teaser,
    speakers: addaInfo.speakers,
    img: firstImage(html, thumb || ''),
    summary: buildCleanSummary(html, meta),
    wordCount,
    publishedIso: publishedIso || '',
    updatedIso: updatedIso || ''
  };
  return {
    post,
    rawLabels: rawLabels || [],
    hasFaq,
    hasMeta,
    quotes: extractQuotesFromHtml(html, post),
    glossary: extractGlossaryFromHtml(html, post),
    quizItems: extractQuizFromHtml(html, post)
  };
}

/**
 * Blogger's full feed (/feeds/posts/default) caps each HTTP response at ~1 MB,
 * returning fewer entries than max-results (e.g., 32, 19, 19, 6 across 76 posts).
 * NEVER stop just because entries.length < maxResults — paginate until
 * records.length >= openSearch$totalResults or an empty page is returned!
 */
async function fetchAllPostsViaFeed() {
  const records = [];
  const seenUrls = new Set();
  let start = 1;
  let total = 0;
  for (let page = 0; page < 60; page++) {
    const url = `${BLOG_ORIGIN}/feeds/posts/default?alt=json&max-results=150&start-index=${start}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Feed HTTP ${res.status} at start-index=${start}`);
    const data = await res.json();
    const entries = data?.feed?.entry || [];
    total = parseInt(data?.feed?.openSearch$totalResults?.$t || String(total || 0), 10);
    if (!entries.length) break;
    let added = 0;
    for (const en of entries) {
      const alt = (en.link || []).find(l => l.rel === 'alternate')?.href || '';
      const key = alt || en.id?.$t || `${start}-${added}`;
      if (seenUrls.has(key)) continue;
      seenUrls.add(key);
      const html = en.content?.$t || en.summary?.$t || '';
      const rawLabels = (en.category || []).map(c => c.term).filter(Boolean);
      records.push(buildPostRecord(
        en.title?.$t || '', alt, html, rawLabels,
        en.media$thumbnail?.url || '', en.published?.$t || '', en.updated?.$t || ''
      ));
      added++;
    }
    start += entries.length;
    console.log(`  Feed page ${page + 1}: +${added} posts (total collected ${records.length}/${total || '?'})`);
    if (added === 0 || (total && records.length >= total)) break;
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

function buildAutoIssues(posts) {
  const specs = [
    { num: 1, id: 'issue-01-bangladesh', title: 'অজানা বাংলাদেশ ও বিস্মৃত ঐতিহ্য', subtitle: 'বাংলার প্রত্নতত্ত্ব, ইতিহাস ও অচেনা অধ্যায়ের প্রামাণ্য ডসিয়ার', cat: 'অজানা বাংলাদেশ' },
    { num: 2, id: 'issue-02-science', title: 'বিজ্ঞানের নেপথ্য বিপ্লব', subtitle: 'যে আবিষ্কার ও চিন্তাবিদরা আজকের বিশ্ব গড়েছেন', cat: 'বিজ্ঞানের ইতিহাস' },
    { num: 3, id: 'issue-03-women', title: 'ভুলে যাওয়া নারীদের গল্প', subtitle: 'ইতিহাস বদলে দেওয়া অথচ উপেক্ষিত অসাধারণ নারীরা', cat: 'ভুলে যাওয়া নারীরা' },
    { num: 4, id: 'issue-04-space', title: 'মহাকাশ ও স্পেস রেসের অজানা অধ্যায়', subtitle: 'পৃথিবীর সীমানা ছাড়িয়ে মানুষের সাহসী অভিযাত্রা', cat: 'মহাকাশ ও স্পেস রেস' },
    { num: 5, id: 'issue-05-war', title: 'যুদ্ধের নেপথ্য সিদ্ধান্ত', subtitle: 'রক্তক্ষয়ী ময়দানের আড়ালে মানুষ ও কূটনীতির কাহিনি', cat: 'যুদ্ধের নেপথ্য' },
    { num: 6, id: 'issue-06-mystery', title: 'অমীমাংসিত রহস্যের ফাইল', subtitle: 'যে ঘটনাগুলোর পূর্ণ উত্তর আজও খুঁজে চলেছে বিজ্ঞান ও ইতিহাস', cat: 'রহস্য ও অমীমাংসিত ঘটনা' }
  ];
  return specs.map(sp => {
    const list = posts.filter(p => (p.labels || []).includes(sp.cat));
    if (list.length < 2) return null;
    const ordered = list.slice().sort((a, b) => (b.wordCount || 0) - (a.wordCount || 0));
    const totalWords = ordered.slice(0, 6).reduce((s, p) => s + (p.wordCount || 1500), 0);
    return {
      num: sp.num,
      id: sp.id,
      title: sp.title,
      subtitle: sp.subtitle,
      category: sp.cat,
      totalMins: Math.max(10, Math.round(totalWords / 180)),
      coverImg: ordered[0]?.img || '',
      coverImgs: ordered.slice(0, 3).map(p => p.img).filter(Boolean),
      items: ordered.slice(0, 6).map(p => ({ title: p.title, url: p.url, eventStart: p.eventStart, wordCount: p.wordCount }))
    };
  }).filter(Boolean);
}

function buildAutoComparePairs(posts) {
  const pairs = [];
  const find = (re) => posts.find(p => re.test(p.title));
  const pack = (p) => ({
    title: p.title,
    url: p.url,
    img: p.img || '',
    category: (p.labels && p.labels[0]) || '',
    era: p.era,
    eventStart: p.eventStart,
    places: (p.places || []).map(x => x.name),
    people: p.people || [],
    sourcesCount: (p.sources || []).length,
    wordCount: p.wordCount,
    summary: (p.summary || '').slice(0, 170),
    keyFacts: (p.keyFacts || []).slice(0, 3)
  });
  const specs = [
    { id: 'bose-vs-edison', title: 'জগদীশচন্দ্র বসু (রেডিও) বনাম বিদ্যুতের যুদ্ধ (এডিসন–টেসলা)', angle: 'আবিষ্কারের কৃতিত্ব ও প্রচারণার রাজনীতি', a: /বসু বনাম মার্কনি/, b: /এডিসন বনাম টেসলা/ },
    { id: 'vonneumann-vs-turing', title: 'ভন নিউম্যান আর্কিটেকচার বনাম অ্যালান টুরিং ও এনিগমা', angle: 'আধুনিক কম্পিউটারের দুই ভিত্তিপ্রস্তর', a: /ভন নিউম্যান আর্কিটেকচার/, b: /অ্যালান টুরিং এনিগমা/ },
    { id: 'mahasthan-vs-wari', title: 'মহাস্থানগড় (পুণ্ড্রনগর) বনাম উয়ারী-বটেশ্বর', angle: 'প্রাচীন বাংলার দুই নগর সভ্যতা', a: /মহাস্থানগড়/, b: /উয়ারী-বটেশ্বর/ },
    { id: 'paharpur-vs-shalban', title: 'সোমপুর মহাবিহার বনাম শালবন বিহার', angle: 'বাংলার বৌদ্ধ স্থাপত্য ও বিদ্যাপীঠ', a: /সোমপুর মহাবিহার/, b: /শালবন বিহার/ },
    { id: 'franklin-vs-johnson', title: 'রোজালিন্ড ফ্র্যাংকলিন বনাম ক্যাথরিন জনসন', angle: 'বিজ্ঞানে উপেক্ষিত দুই পথিকৃৎ নারী', a: /রোজালিন্ড ফ্র্যাংকলিন/, b: /ক্যাথরিন জনসন/ },
    { id: 'nazrul-early-vs-silent', title: 'কাজী নজরুলের জীবনী বনাম নীরব বছর', angle: 'বিদ্রোহী কবির জীবন ও বাকশক্তি হারানোর অধ্যায়', a: /কাজী নজরুল ইসলামের জীবনী/, b: /নজরুলের নীরব বছর/ },
    { id: 'kakon-vs-taramon', title: 'কাঁকন বিবি বনাম তারামন বিবি (বীর প্রতীক)', angle: 'মুক্তিযুদ্ধে বাংলার দুই বীরাঙ্গনা যোদ্ধা', a: /কাঁকন বিবি/, b: /তারামন বিবি/ },
    { id: 'rosetta-vs-indus', title: 'রোজেটা পাথর বনাম সিন্ধু সভ্যতার লিপি', angle: 'প্রাচীন পাঠোদ্ধার বনাম অমীমাংসিত লিপি', a: /রোজেটা পাথর/, b: /সিন্ধু সভ্যতার লিপি/ },
    { id: 'apollo8-vs-jwst', title: 'অ্যাপোলো ৮ বনাম জেমস ওয়েব টেলিস্কোপ', angle: 'মহাকাশ জয়ে মানুষের চোখ ও অভিযান', a: /অ্যাপোলো ৮/, b: /জেমস ওয়েব টেলিস্কোপ/ },
    { id: 'pasteur-vs-salk', title: 'লুই পাস্তুর (জলাতঙ্ক) বনাম জোনাস সল্ক (পোলিও)', angle: 'টিকা আবিষ্কারের দুই মানবিক বিপ্লব', a: /লুই পাস্তুর/, b: /জোনাস সল্ক/ }
  ];
  for (const sp of specs) {
    const pa = find(sp.a), pb = find(sp.b);
    if (pa && pb) {
      pairs.push({ id: sp.id, title: sp.title, angle: sp.angle || '', left: pack(pa), right: pack(pb) });
    }
  }
  return pairs;
}

function buildEditorialAudit(records) {
  const missingSources = [];
  const missingEventStart = [];
  const missingMonthDay = [];
  const missingKeyFacts = [];
  const badLabels = [];
  const unmappedPlaces = new Set();

  for (const r of records) {
    const p = r.post;
    if (!p.sources || !p.sources.length) missingSources.push({ title: p.title, url: p.url });
    if (p.eventStart == null) missingEventStart.push({ title: p.title, url: p.url });
    if (!p.eventMonthDay) missingMonthDay.push({ title: p.title, url: p.url });
    if (!p.keyFacts || !p.keyFacts.length) missingKeyFacts.push({ title: p.title, url: p.url });
    for (const rl of (r.rawLabels || [])) {
      if (KNOWN_UNPREFIXED_PEOPLE.has(rl) || ERA_SPELLING_MAP[rl.replace(/^যুগ:/, '')]) {
        badLabels.push({ label: rl, title: p.title, url: p.url });
      }
    }
    for (const pl of (p.places || [])) {
      if (pl.lat == null && !pl.extraterrestrial) unmappedPlaces.add(pl.name);
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    totalPosts: records.length,
    counts: {
      missingSources: missingSources.length,
      missingEventStart: missingEventStart.length,
      missingMonthDay: missingMonthDay.length,
      missingKeyFacts: missingKeyFacts.length,
      badLabels: badLabels.length,
      unmappedPlaces: unmappedPlaces.size
    },
    missingSources,
    badLabels,
    unmappedPlaces: [...unmappedPlaces].sort((a, b) => a.localeCompare(b, 'bn'))
  };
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
    `- [ইতিহাসের এই দিনে](${BLOG_ORIGIN}/p/on-this-day_0633465850.html): তারিখ ও মাসভিত্তিক ঐতিহাসিক ঘটনাপঞ্জি`,
    `- [সাম্প্রতিক হালনাগাদ](${BLOG_ORIGIN}/p/updates.html): নতুন প্রকাশিত ও পরিমার্জিত নিবন্ধের তালিকা`,
    `- [ঐতিহাসিক তুলনা করুন](${BLOG_ORIGIN}/p/compare.html): ঐতিহাসিক ব্যক্তিত্ব, আবিষ্কার ও ঘটনার পাশাপাশি তুলনামূলক বিশ্লেষণ`,
    `- [ইতিহাস কুইজ](${BLOG_ORIGIN}/p/quiz.html): ব্যাখ্যা ও সূত্রসহ ইন্টারেক্টিভ ইতিহাস কুইজ`,
    `- [সম্পূর্ণ সাইটম্যাপ](${BLOG_ORIGIN}/p/sitemap.html): সকল ${posts.length}টি নিবন্ধ ও বিভাগের পূর্ণাঙ্গ সূচি`,
    '',
    '## Topic Distribution (Non-Indexed Label Taxonomy — Use Canonical Articles & Sitemap Above)',
    ...topCats.map(([c, cnt]) => `- ${c}: ${cnt}টি প্রামাণ্য নিবন্ধ`),
    '',
    `## All Canonical Articles (${posts.length} Published)`,
    ...posts.map(p => `- [${p.title}](${p.url})${p.era ? ` [${p.era}]` : ''}${p.summary ? ': ' + p.summary.slice(0, 120) : ''}`)
  ];
  return lines.join('\n') + '\n';
}

function buildLlmsFullTxt(posts, quotes, glossary) {
  const lines = [
    '# প্রত্নালাপ (Pratnalap) — Full Archive Digest',
    '',
    `> Updated: ${new Date().toISOString()} · Total Canonical Articles: ${posts.length} · Glossary Terms: ${glossary.length} · Historical Quotes: ${quotes.length}`,
    `> Origin: ${BLOG_ORIGIN}/`,
    '',
    '## Canonical Articles with Summaries & Key Facts',
    ''
  ];
  for (const p of posts) {
    lines.push(`### ${p.title}`);
    lines.push(`- URL: ${p.url}`);
    if (p.labels && p.labels.length) lines.push(`- Categories: ${p.labels.join(', ')}`);
    if (p.era) lines.push(`- Era: ${p.era}`);
    if (p.eventStart != null) lines.push(`- Event Year: ${p.eventStart < 0 ? `${Math.abs(p.eventStart)} BCE` : `${p.eventStart} CE`}`);
    if (p.people && p.people.length) lines.push(`- Figures: ${p.people.slice(0, 8).join(', ')}`);
    if (p.places && p.places.length) lines.push(`- Places: ${p.places.slice(0, 8).map(x => x.name).join(', ')}`);
    if (p.summary) lines.push(`- Summary: ${p.summary}`);
    if (p.keyFacts && p.keyFacts.length) {
      lines.push('- Key Facts:');
      for (const kf of p.keyFacts.slice(0, 5)) lines.push(`  - ${kf}`);
    }
    lines.push('');
  }
  if (glossary.length) {
    lines.push('## Historical & Scientific Glossary (Sample)');
    for (const g of glossary.slice(0, 80)) {
      lines.push(`- **${g.term}**: ${g.def}`);
    }
    lines.push('');
  }
  return lines.join('\n') + '\n';
}

function buildArdManifest(posts) {
  const hostId = BLOG_ORIGIN.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  const cdnBase = 'https://cdn.jsdelivr.net/gh/easinarafat81/pratnalap-assets@main/data';
  return {
    specVersion: '1.0',
    host: {
      displayName: 'প্রত্নালাপ (Pratnalap)',
      identifier: hostId
    },
    entries: [
      {
        identifier: `urn:air:${hostId}:catalog:archive-index`,
        displayName: `Pratnalap Structured Archive Index (${posts.length} Articles)`,
        type: 'application/json',
        url: `${cdnBase}/pratnalap-index.json`,
        representativeQueries: [
          'List Bengali historical and science articles published on Pratnalap',
          'Find historical timeline events, eras, and curated issues on Pratnalap',
          'Get verified historical quotes and glossary definitions from Pratnalap',
          'প্রত্নালাপের অজানা বাংলাদেশ ও বিজ্ঞানের ইতিহাসের প্রবন্ধগুলো কী কী?'
        ]
      },
      {
        identifier: `urn:air:${hostId}:catalog:search-index`,
        displayName: 'Pratnalap Fast Entity & Full-Text Search Index',
        type: 'application/json',
        url: `${cdnBase}/search-index.json`,
        representativeQueries: [
          'Search Pratnalap articles by historical person, place, or era',
          'Find articles about Bengal history, space race, or forgotten women',
          'প্রত্নালাপে কোনো ঐতিহাসিক ব্যক্তি বা ঘটনা খুঁজুন'
        ]
      },
      {
        identifier: `urn:air:${hostId}:docs:llms-summary`,
        displayName: 'Pratnalap LLMs.txt Site & Canonical Article Directory',
        type: 'text/markdown; profile="urn:air:agent-skills"',
        url: `${cdnBase}/llms.txt`,
        representativeQueries: [
          'Summarize what Pratnalap publishes and its editorial verification policy',
          'List canonical article URLs and research hubs on Pratnalap',
          'Where are the timeline, atlas, glossary, and editorial policies on Pratnalap?'
        ]
      },
      {
        identifier: `urn:air:${hostId}:docs:llms-full`,
        displayName: 'Pratnalap Full Markdown Knowledge Digest',
        type: 'text/markdown; profile="urn:air:agent-skills"',
        url: `${cdnBase}/llms-full.txt`,
        representativeQueries: [
          'Read complete summaries and key facts of Pratnalap articles in Markdown',
          'Extract historical figures, dates, and Bengali glossary terms from Pratnalap',
          'প্রত্নালাপের সকল প্রবন্ধের মূল তথ্য ও সারসংক্ষেপ পড়ুন'
        ]
      }
    ]
  };
}

async function sendTelegramAudit(audit) {
  if (!TG_TOKEN || !TG_CHAT) return;
  const c = audit.counts;
  if (!c.missingSources && !c.badLabels && !c.unmappedPlaces) return;
  const lines = [
    `🧭 প্রত্নালাপ এডিটরিয়াল লিন্টার (${audit.totalPosts}টি পোস্ট)`,
    `• তথ্যসূত্র নেই: ${c.missingSources}টি`,
    `• ভুল লেবেল/বানান: ${c.badLabels}টি`,
    `• মানচিত্রে অনির্দিষ্ট স্থান: ${c.unmappedPlaces}টি`,
    `• eventStart নেই: ${c.missingEventStart}টি | eventMonthDay নেই: ${c.missingMonthDay}টি`
  ];
  if (audit.unmappedPlaces.length) {
    lines.push(`📍 নতুন স্থান: ${audit.unmappedPlaces.slice(0, 12).join(', ')}`);
  }
  await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: TG_CHAT, text: lines.join('\n') })
  }).catch(() => {});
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
  console.log(`Fetched ALL ${posts.length} posts from ${BLOG_ORIGIN}`);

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

  const quizSeen = new Set();
  const autoQuizPool = [];
  for (const r of records) {
    for (const qi of (r.quizItems || [])) {
      const k = qi.q.slice(0, 90);
      if (!quizSeen.has(k)) { quizSeen.add(k); autoQuizPool.push(qi); }
    }
  }

  const autoCompare = buildAutoComparePairs(posts);
  const autoIssues = buildAutoIssues(posts);
  const editorialAudit = buildEditorialAudit(records);

  const centralIndex = {
    v: 1,
    generatedAt: new Date().toISOString(),
    posts,
    quotes,
    glossary,
    issues: autoIssues,
    collections: [],
    paths: buildAutoPaths(posts),
    teacherPacks: [],
    compare: autoCompare,
    quizPoolTotal: autoQuizPool.length,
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
      for (const k of ['collections', 'teacherPacks', 'images', 'sourceDocs', 'corrections']) {
        if (Array.isArray(prev[k]) && prev[k].length) centralIndex[k] = prev[k];
      }
      if (Array.isArray(prev.compare) && prev.compare.length > autoCompare.length) {
        centralIndex.compare = prev.compare;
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

  // Normalized compact quiz pool JSON (lazy-loaded only on /p/quiz.html so pratnalap-index.json stays fast & lean)
  const qpPostIdx = new Map();
  const qpPosts = [];
  const qpItems = [];
  for (const qi of autoQuizPool) {
    const uKey = qi.postUrl || qi.postTitle || '';
    let pIdx = qpPostIdx.get(uKey);
    if (pIdx === undefined) {
      pIdx = qpPosts.length;
      qpPostIdx.set(uKey, pIdx);
      qpPosts.push({ t: qi.postTitle || '', u: qi.postUrl || '', c: qi.cat || '', e: qi.era || '' });
    }
    qpItems.push({ q: qi.q, o: qi.opts, a: qi.ans, x: qi.explain || '', p: pIdx });
  }
  const compactQuizPool = { v: 2, generatedAt: centralIndex.generatedAt, total: qpItems.length, posts: qpPosts, items: qpItems };

  // Enriched compact search index (posts + people + places + era for fast client Command Palette)
  const searchIndex = posts.map(p => ({
    t: p.title,
    u: p.url,
    i: p.img,
    c: p.labels,
    e: p.era || '',
    p: (p.people || []).slice(0, 6),
    pl: (p.places || []).map(x => x.name).slice(0, 6),
    s: p.summary.slice(0, 120),
    ts: Date.parse(p.updatedIso || p.publishedIso || '') || 0
  }));

  // Lean homepage/cover core index (omits heavy full claim/source/glossary arrays for faster mobile boot)
  const coreIndex = {
    v: 1,
    generatedAt: centralIndex.generatedAt,
    totalPosts: posts.length,
    issues: centralIndex.issues || [],
    quotes: quotes.slice(0, 20),
    posts: posts.map(p => ({
      title: p.title,
      url: p.url,
      labels: p.labels,
      era: p.era || '',
      eventStart: p.eventStart,
      eventMonthDay: p.eventMonthDay,
      img: p.img,
      summary: (p.summary || '').slice(0, 160),
      wordCount: p.wordCount || 1400,
      sourcesCount: (p.sources || []).length,
      hasClaims: Array.isArray(p.claims) && p.claims.length > 0,
      addaTeaser: Array.isArray(p.addaTeaser) ? p.addaTeaser.slice(0, 2) : [],
      speakers: p.speakers || {},
      publishedIso: p.publishedIso,
      updatedIso: p.updatedIso
    }))
  };

  fs.writeFileSync(idxPath, JSON.stringify(centralIndex), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'index-core.json'), JSON.stringify(coreIndex), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'search-index.json'), JSON.stringify(searchIndex), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'quotes.json'), JSON.stringify(quotes), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'glossary.json'), JSON.stringify(centralIndex.glossary), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'editorial-audit.json'), JSON.stringify(editorialAudit, null, 2), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'llms.txt'), buildLlmsTxt(posts), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'llms-full.txt'), buildLlmsFullTxt(posts, quotes, centralIndex.glossary), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'ard.json'), JSON.stringify(buildArdManifest(posts), null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'quiz-pool.json'), JSON.stringify(compactQuizPool), 'utf8');

  console.log(`Wrote pratnalap-index.json (${posts.length} posts, ${quotes.length} quotes, ${centralIndex.glossary.length} glossary, ${compactQuizPool.total} quizQs in quiz-pool.json, ${centralIndex.paths.length} paths, ${centralIndex.compare.length} compare pairs)`);
  console.log(`Editorial Audit: missingSources=${editorialAudit.counts.missingSources}, badLabels=${editorialAudit.counts.badLabels}, unmappedPlaces=${editorialAudit.counts.unmappedPlaces}, onThisDayDated=${posts.filter(p => p.eventMonthDay).length}/${posts.length}`);

  await sendTelegramAudit(editorialAudit);
  await pingIndexNow(posts);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
