#!/usr/bin/env node
/**
 * Pratnalap 7-Character Multi-Voice Bangla Audio-Drama Pipeline (Azure AI Speech Neural TTS -> MP3 for R2)
 * Parses Addar Bondhura dialogue turns (নিরব, শাহিন, মোহন, ইলিয়াস, জহির, হাসান, জিসান) into multi-voice SSML!
 * Usage:
 *   AZURE_SPEECH_KEY=... AZURE_SPEECH_REGION=southeastasia node audio-tts-pipeline.mjs article.html out.mp3
 */
import fs from 'node:fs';

const inFile = process.argv[2];
const outFile = process.argv[3] || 'article-audio.mp3';
const KEY = (process.env.AZURE_SPEECH_KEY || '').trim();
const REGION = (process.env.AZURE_SPEECH_REGION || 'southeastasia').trim();
const DEFAULT_VOICE = (process.env.AZURE_VOICE || 'bn-BD-NabanitaNeural').trim();

if (!inFile || !KEY) {
  console.error('Usage: AZURE_SPEECH_KEY=<key> AZURE_SPEECH_REGION=southeastasia node audio-tts-pipeline.mjs <input.txt|html> <out.mp3>');
  process.exit(1);
}

const CHAR_VOICES = {
  'নিরব':   { voice: 'bn-BD-PradeepNeural',  pitch: '+0%',  rate: '-3%' },
  'শাহিন':  { voice: 'bn-IN-BashkarNeural',  pitch: '-4%',  rate: '+2%' },
  'মোহন':   { voice: 'bn-BD-PradeepNeural',  pitch: '+4%',  rate: '-5%' },
  'ইলিয়াস': { voice: 'bn-IN-BashkarNeural',  pitch: '-2%',  rate: '-6%' },
  'ইলিয়াস': { voice: 'bn-IN-BashkarNeural',  pitch: '-2%',  rate: '-6%' },
  'জহির':   { voice: 'bn-BD-PradeepNeural',  pitch: '+6%',  rate: '+4%' },
  'হাসান':  { voice: 'bn-IN-BashkarNeural',  pitch: '-6%',  rate: '-8%' },
  'জিসান':  { voice: 'bn-BD-PradeepNeural',  pitch: '+2%',  rate: '-2%' }
};

const rawHtml = fs.readFileSync(inFile, 'utf8')
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<figure[\s\S]*?<\/figure>/gi, ' ');

const blocks = rawHtml
  .replace(/<\/(?:p|h[1-6]|li|div|blockquote)>/gi, '\n')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/gi, ' ')
  .split(/\n+/)
  .map(s => s.replace(/\s+/g, ' ').trim())
  .filter(s => s.length >= 6);

const escXml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const speakerRe = /^(নিরব|শাহিন|মোহন|ইলিয়াস|ইলিয়াস|জহির|হাসান|জিসান)\s*[:：]\s*(.+)$/;

let charCount = 0;
const ssmlParts = [];
for (const blk of blocks) {
  if (charCount > 9000) break;
  const m = blk.match(speakerRe);
  if (m && CHAR_VOICES[m[1]]) {
    const cv = CHAR_VOICES[m[1]];
    const line = m[2].trim();
    charCount += line.length;
    ssmlParts.push(`<voice name='${cv.voice}'><prosody rate='${cv.rate}' pitch='${cv.pitch}'>${escXml(line)}</prosody><break time='350ms'/></voice>`);
  } else {
    charCount += blk.length;
    ssmlParts.push(`<voice name='${DEFAULT_VOICE}'><prosody rate='-4%'>${escXml(blk)}</prosody><break time='300ms'/></voice>`);
  }
}

const ssml = `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='bn-BD'>${ssmlParts.join('')}</speak>`;

const res = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
  method: 'POST',
  headers: {
    'Ocp-Apim-Subscription-Key': KEY,
    'Content-Type': 'application/ssml+xml',
    'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
    'User-Agent': 'PratnalapAudioDrama/4.0'
  },
  body: ssml
});

if (!res.ok) {
  console.error('Azure TTS Error:', res.status, await res.text());
  process.exit(1);
}

const buf = Buffer.from(await res.arrayBuffer());
fs.writeFileSync(outFile, buf);
console.log(`Generated multi-voice audio-drama ${outFile} (${buf.length} bytes, ${ssmlParts.length} segments).`);
console.log(`Upload to Cloudflare R2 (e.g. npx wrangler r2 object put pratnalap-audio/${outFile} --file ${outFile}) and embed <div data-dp-audio="https://media.yourdomain.com/${outFile}"></div> in your article.`);
