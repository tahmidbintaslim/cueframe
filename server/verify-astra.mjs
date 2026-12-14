import { writeFile } from 'node:fs/promises';
import { analyzeRecording } from './astra.mjs';

// Check the source recording after inference. These labels never enter the model prompt.
const expected = [
  { start: 3, visual: /standard|express|business days|arrival/i, spoken: /arrive|dates/i },
  { start: 10, visual: /express|total|12/i, spoken: /total|twelve|12/i },
  { start: 19, visual: /continue/i, spoken: /payment/i },
];
const result = await analyzeRecording({key:process.env.OPENAI_API_KEY});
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
if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(result) + '\n');
