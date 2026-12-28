#!/usr/bin/env node
/**
 * Pratnalap Neural Bangla Audio Pipeline (Azure AI Speech TTS -> MP3 for R2)
 * Usage: AZURE_SPEECH_KEY=... AZURE_SPEECH_REGION=southeastasia node audio-tts-pipeline.mjs article.txt out.mp3
 */
import fs from 'node:fs';

const inFile = process.argv[2];
const outFile = process.argv[3] || 'article-audio.mp3';
const KEY = (process.env.AZURE_SPEECH_KEY || '').trim();
const REGION = (process.env.AZURE_SPEECH_REGION || 'southeastasia').trim();
const VOICE = (process.env.AZURE_VOICE || 'bn-BD-NabanitaNeural').trim();

if (!inFile || !KEY) {
  console.error('Usage: AZURE_SPEECH_KEY=<key> AZURE_SPEECH_REGION=southeastasia node audio-tts-pipeline.mjs <input.txt|html> <out.mp3>');
  process.exit(1);
}

const raw = fs.readFileSync(inFile, 'utf8')
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/gi, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const escXml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ssml = `<speak version='1.0' xml:lang='bn-BD'><voice name='${VOICE}'><prosody rate='-4%'>${escXml(raw.slice(0, 9000))}</prosody></voice></speak>`;

const res = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
  method: 'POST',
  headers: {
    'Ocp-Apim-Subscription-Key': KEY,
    'Content-Type': 'application/ssml+xml',
    'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
    'User-Agent': 'PratnalapTTS/2.0'
  },
  body: ssml
});

if (!res.ok) {
  console.error('Azure TTS Error:', res.status, await res.text());
  process.exit(1);
}

const buf = Buffer.from(await res.arrayBuffer());
fs.writeFileSync(outFile, buf);
console.log(`Generated ${outFile} (${buf.length} bytes). Upload to Cloudflare R2 and embed <div data-dp-audio="https://media.yourdomain.com/${outFile}"></div> in your post.`);
