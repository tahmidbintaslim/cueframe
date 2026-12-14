import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { analyzeRecording } from './astra.mjs';

// Check the source recording after inference. These labels never enter the model prompt.
const expected = [
  { start: 3, visual: /standard|express|business days|arrival/i, spoken: /arrive|dates/i },
  { start: 10, visual: /express|total|12/i, spoken: /total|twelve|12/i },
  { start: 19, visual: /continue/i, spoken: /payment/i },
];
const saved = process.argv[2] === '--saved';
const result = saved
  ? JSON.parse(await readFile(new URL('../dist/astra-result.json', import.meta.url), 'utf8'))
  : await analyzeRecording({key:process.env.OPENAI_API_KEY});
if (saved) {
  const clip = await readFile(new URL('../dist/checkout-review.mp4', import.meta.url));
  if (result.sha256 !== createHash('sha256').update(clip).digest('hex') ||
      result.model !== 'gpt-6.3-astra' || result.audioReturned !== true || result.framesReturned !== 26 ||
      !result.cards[1]?.detail.includes('At payment') || !result.cards[1]?.detail.includes('$261.00')) {
    throw new Error('The saved analysis does not match the checkout video or pricing request.');
  }
}
console.log(JSON.stringify(result, null, 2));
if (result.cards.length !== expected.length) {
  throw new Error('Expected one card per request in the checkout review.');
}
for (const [index, {start, visual, spoken}] of expected.entries()) {
  const card = result.cards[index];
  const nearRequest = card.at >= start - 0.5 && card.at <= start + 1.5;
  if (!nearRequest || !visual.test(card.title + ' ' + card.detail) || !spoken.test(card.quote)) {
    throw new Error(`Check the timing, visual label and spoken request at ${start}s before publishing.`);
  }
}
if (!saved && process.argv[2]) await writeFile(process.argv[2], JSON.stringify(result) + '\n');
