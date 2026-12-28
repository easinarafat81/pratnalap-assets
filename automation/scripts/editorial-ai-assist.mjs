#!/usr/bin/env node
/**
 * Pratnalap Human-in-the-Loop Editorial AI Assistant (Gemini API)
 * Usage: GEMINI_API_KEY=... node editorial-ai-assist.mjs draft-post.html
 * Outputs draft dp-meta JSON, .dp-keyfacts HTML, and .dp-faq HTML for human review.
 */
import fs from 'node:fs';

const file = process.argv[2];
const API_KEY = (process.env.GEMINI_API_KEY || '').trim();
if (!file || !API_KEY) {
  console.error('Usage: GEMINI_API_KEY=<key> node editorial-ai-assist.mjs <article-file.html|md>');
  process.exit(1);
}

const raw = fs.readFileSync(file, 'utf8').slice(0, 18000);
const prompt = `তুমি প্রত্নালাপের (বাংলা ইতিহাস ও বিজ্ঞান প্ল্যাটফর্ম) একজন প্রামাণ্য সম্পাদক।
নিচের খসড়া নিবন্ধটি পড়ে শুধুমাত্র যাচাইযোগ্য তথ্যের ভিত্তিতে একটি valid JSON রিটার্ন করো (কোনো অতিরিক্ত লেখা নয়):
{
  "dpMeta": {
    "v": 1,
    "eventStart": null,
    "eventEnd": null,
    "eventMonthDay": null,
    "approx": false,
    "era": "যুগের নাম বা null",
    "people": ["ব্যক্তির নাম"],
    "places": [{"name": "স্থানের নাম", "lat": null, "lng": null}],
    "series": null,
    "evidenceLevel": "secondary",
    "keyFacts": ["মূল তথ্য ১ (এক বাক্যে)", "মূল তথ্য ২", "মূল তথ্য ৩"],
    "sources": []
  },
  "faqs": [
    {"q": "পাঠকের সম্ভাব্য প্রশ্ন ১?", "a": "সংক্ষিপ্ত তথ্যনির্ভর উত্তর ১।"},
    {"q": "পাঠকের সম্ভাব্য প্রশ্ন ২?", "a": "সংক্ষিপ্ত তথ্যনির্ভর উত্তর ২।"}
  ],
  "wikidataEntities": ["সম্ভাব্য Wikidata সত্তার ইংরেজি নাম"]
}

নিবন্ধ:
${raw}`;

const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(API_KEY)}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
  })
});

if (!res.ok) {
  console.error('Gemini API Error:', res.status, await res.text());
  process.exit(1);
}

const data = await res.json();
const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
const parsed = JSON.parse(txt);

console.log('\n<!-- ===== 1. পেস্ট করুন পোস্টের শুরুতে (.dp-keyfacts — AEO/GEO) ===== -->');
console.log('<aside class="dp-keyfacts" aria-label="এক নজরে"><h2 class="dp-keyfacts-head">এক নজরে</h2><ul class="dp-keyfacts-list">');
for (const kf of (parsed.dpMeta?.keyFacts || [])) console.log(`  <li>${kf}</li>`);
console.log('</ul></aside>');

console.log('\n<!-- ===== 2. পেস্ট করুন পোস্টের শেষে (.dp-faq) ===== -->');
console.log('<div class="dp-faq"><h3 class="dp-faq-heading">সাধারণ জিজ্ঞাসা</h3>');
for (const f of (parsed.faqs || [])) {
  console.log(`  <details class="dp-faq-item"><summary class="dp-faq-q">${f.q}</summary><div class="dp-faq-a"><p>${f.a}</p></div></details>`);
}
console.log('</div>');

console.log('\n<!-- ===== 3. পেস্ট করুন পোস্টের একদম নিচে (dp-meta JSON) ===== -->');
console.log(`<script type="application/json" class="dp-meta">\n${JSON.stringify(parsed.dpMeta || {}, null, 2)}\n</script>`);
console.log('\n<!-- Wikidata entities to review:', JSON.stringify(parsed.wikidataEntities || []), '-->');
