import assert from "node:assert/strict";
import { register } from "node:module";
register(new URL("./ts-loader.mjs", import.meta.url));

const store = await import("../src/lib/guest-storage.ts");
globalThis.window = new EventTarget();
let raw = null;
let denyRead = false;
let denyWrite = false;
let writes = 0;
globalThis.localStorage = {
  getItem() { if (denyRead) throw new Error("blocked"); return raw; },
  setItem(key, value) { if (denyWrite) throw new Error("quota"); writes++; raw = value; },
};
const item = { id: "mw:charge:verb:1", word: "charge", partOfSpeech: "verb", definition: "to ask for payment", dateAdded: "2026-11-17" };
let failed = 0;
function check(name, run) {
  try { run(); console.log(`PASS ${name}`); }
  catch (error) { failed++; console.error(`FAIL ${name}: ${error.message}`); }
}
check("save returns success and keeps exact sense", () => {
  assert.equal(store.saveWord(item), true);
  assert.deepEqual(JSON.parse(raw), [item]);
});
check("unreadable data cannot be overwritten", () => {
  const before = writes;
  denyRead = true;
  store.saveWord({ ...item, id: "other" });
  denyRead = false;
  assert.equal(writes, before);
});
for (const corrupt of ["{broken", "{}", "[null]", '[{"id":"broken"}]']) {
  check(`corrupt data remains intact: ${corrupt}`, () => {
    raw = corrupt;
    store.saveWord(item);
    store.removeWord(item.id);
    assert.equal(raw, corrupt);
  });
}
check("failed save can be retried without losing another meaning", () => {
  raw = JSON.stringify([item]);
  denyWrite = true;
  const second = { ...item, id: "mw:charge:verb:2", definition: "to accuse" };
  assert.equal(store.saveWord(second), false);
  assert.deepEqual(JSON.parse(raw), [item]);
  denyWrite = false;
  assert.equal(store.saveWord(second), true);
  assert.deepEqual(JSON.parse(raw), [second, item]);
});
denyRead = false;
denyWrite = false;
check("failed removal keeps the saved meaning and can be retried", () => {
  raw = JSON.stringify([item]);
  denyWrite = true;
  store.removeWord(item.id);
  assert.deepEqual(JSON.parse(raw), [item]);
  denyWrite = false;
  store.removeWord(item.id);
  assert.deepEqual(JSON.parse(raw), []);
});
check("writes preserve a newer value from another tab and source provenance", () => {
  const other = { ...item, id: "wikt:charge:verb:2", senseOrigin: "learner-selected", source: { provider: "wiktionary", entry: "charge", url: "https://en.wiktionary.org/wiki/charge", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/" } };
  raw = JSON.stringify([other]);
  store.saveWord(item);
  assert.deepEqual(JSON.parse(raw), [item, other]);
  const before = writes;
  store.saveWord(item);
  assert.equal(writes, before);
});
check("learning and Vietnamese patches preserve other fields and senses", () => {
  raw = JSON.stringify([item, { ...item, id: "other" }]);
  store.updateSavedWordLearning(item.id, { needsAnotherLook: true });
  store.addSavedWordDefinitionVi(item.id, item.definition, "thu phi");
  const [saved, other] = JSON.parse(raw);
  assert.equal(saved.needsAnotherLook, true);
  assert.equal(saved.definitionVi, "thu phi");
  assert.deepEqual(other, { ...item, id: "other" });
  store.removeWord(item.id);
  assert.deepEqual(JSON.parse(raw), [other]);
});
process.exitCode = failed ? 1 : 0;
