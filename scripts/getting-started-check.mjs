import assert from 'node:assert/strict';
import { register } from 'node:module';
register(new URL('./ts-loader.mjs', import.meta.url));
const { guideKey, readGuide, initializeGuide, advanceGuide } = await import('../src/lib/getting-started.ts');
function store(entries = []) {
  const data = new Map(entries);
  return { get length() { return data.size; }, key: i => [...data.keys()][i] ?? null, getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
}
const session = store();
const fresh = store();
assert.equal(initializeGuide(fresh, session, null, '/'), 'new');
advanceGuide(fresh, null, 'reading');
assert.equal(initializeGuide(fresh, session, null, '/reading'), 'reading');
advanceGuide(fresh, null, 'completed');
advanceGuide(fresh, null, 'reading');
assert.equal(initializeGuide(fresh, session, null, '/'), 'completed');
const skipped = store();
initializeGuide(skipped, session, null, '/');
advanceGuide(skipped, null, 'skipped');
assert.equal(initializeGuide(skipped, session, null, '/'), 'skipped');
for (const value of ['[]', '[{"id":"old"}]']) {
  assert.equal(initializeGuide(store([['wordly_saved_words', value]]), session, null, '/'), 'returning');
}
assert.equal(initializeGuide(store(), store([['wordly:last-dictionary', '?word=bank']]), null, '/'), 'returning');
const deepLink = store();
assert.equal(initializeGuide(deepLink, session, null, '/reading'), 'returning');
assert.equal(initializeGuide(deepLink, session, null, '/'), 'returning');
assert.equal(initializeGuide(store(), session, 'existing-account', '/'), 'returning');
const accounts = store([[guideKey('A'), 'new'], [guideKey('B'), 'reading'], [guideKey(null), 'new']]);
advanceGuide(accounts, 'A', 'skipped');
assert.equal(readGuide(accounts, 'A'), 'skipped');
assert.equal(readGuide(accounts, 'B'), 'reading');
assert.equal(readGuide(accounts, null), 'new');
advanceGuide(accounts, 'B', 'completed');
assert.equal(readGuide(accounts, 'A'), 'skipped');
assert.equal(readGuide(store([[guideKey(null), 'corrupt']]), null), 'returning');
console.log('PASS: first visit, refresh/resume, terminal completion/skip, empty legacy history, deep-link returning visitors, conservative account classification, account/guest isolation, corrupt state.');
