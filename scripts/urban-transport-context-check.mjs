import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
register(pathToFileURL(process.cwd() + '/scripts/ts-loader.mjs'));
const { urbanTransportContext: support } = await import('../src/data/urban-transport-context.ts');
const { validatedContextSense, senseFingerprint } = await import('../src/lib/reading/context-support.ts');
const { flattenSenses, resolveContextSenseOutcome, sentenceWords } = await import('../src/lib/reading/context-sense.ts');
const fixtures = JSON.parse(readFileSync(new URL('../benchmarks/context-support/urban-transport-entries.json', import.meta.url)));
const passage = readFileSync(new URL('../src/data/urban-transport.tsx', import.meta.url), 'utf8');
for (const item of support) {
  assert.ok(passage.includes(item.sentence));
  assert.equal(sentenceWords(item.sentence)[item.wordIndex].toLowerCase(), item.surface);
  const target = { ...item, span: [item.wordIndex, item.wordIndex] };
  const entries = fixtures[item.surface].entries;
  const outcome = resolveContextSenseOutcome({ surface: item.surface, sentence: item.sentence, wordIndex: item.wordIndex, entries });
  assert.ok(outcome);
  const senses = flattenSenses(entries);
  const result = validatedContextSense(support, target, senses);
  assert.equal(result?.sense.id, item.senseId);
  assert.equal(senseFingerprint(result.sense.definition), item.senseCheck);
  assert.equal(validatedContextSense(support, { ...target, sentence: 'An unrelated sentence.' }, senses), null);
  assert.equal(validatedContextSense(support, target, senses.map(s => ({ ...s, definition: 'Changed source meaning.' }))), null);
  assert.equal(validatedContextSense(support, target, senses.filter(s => s.id !== item.senseId)), null);
  console.log('PASS', item.surface, 'exact sentence, source identity, unrelated context, stale and missing sense');
}
