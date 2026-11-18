// Offline behavioural checks for the main /practice queue (not Reading Day 0).
import assert from "node:assert/strict";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadPracticeSession } from "./practice-loader.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(root, "scripts/ts-loader.mjs")));
const p = await loadPracticeSession(root);
const fixture = (i, context = false) => ({
  id: `test:sense:${i}`, word: "bank", partOfSpeech: "noun",
  definition: `Test meaning ${i}`, dateAdded: "2026-11-17T00:00:00.000Z",
  ...(context ? { example: "She visited the bank." } : {}),
});

function finish(items, outcome, initial = p.createPracticeSession(items, () => 0.5)) {
  const original = JSON.stringify(items);
  let session = initial;
  let steps = 0;
  while (session.stage !== "complete") {
    assert.ok(++steps < 200, "A bounded small session must terminate");
    if (session.stage === "quick-review") {
      session = p.continuePracticeAfterReview(session);
      continue;
    }
    const next = p.getNextPracticePrompt(session);
    assert.ok(next, "Every question stage must expose an answerable prompt");
    assert.ok(items.some(item => item.id === next.prompt.meaningId));
    assert.equal(next.prompt.meaning.id, next.prompt.meaningId);
    session = p.advancePracticePass(p.recordPracticeAttempt(next.session, next.prompt, outcome(next.prompt)));
  }
  assert.equal(JSON.stringify(items), original, "Planning/answering cannot mutate saved items");
  assert.equal(new Set(session.attempts.map(a => a.meaningId)).size, initial.allMeaningIds.length,
    "Every saved exact sense must be attempted, including identical headwords");
  return session;
}

assert.equal(p.getNextPracticePrompt(p.createPracticeSession([])), null);
for (const count of [1, 2, 5, 6, 13]) {
  for (const context of [false, true]) {
    const items = Array.from({ length: count }, (_, i) => fixture(i, context));
    const success = finish(items, prompt => prompt.exerciseType === "explain-meaning" ? "self-confirmed" : "correct");
    assert.equal(p.getSessionOutstandingCount(success), 0);
    assert.equal(new Set(success.clearedMeaningIds).size, count);
    const missed = finish(items, () => "revealed");
    assert.equal(p.getSessionOutstandingCount(missed), count);
    for (const item of items) assert.equal(missed.attempts.filter(a => a.meaningId === item.id).length, p.MAX_MISSES_PER_MEANING);
  }
}
const one = fixture(0, true);
assert.equal(p.canChooseMeaning(one, [one]), false, "One item must not create a fake multiple-choice test");
assert.equal(p.getAttemptEffect(one, "explain-meaning", "self-confirmed"), "needs-stronger");
assert.equal(p.getAttemptEffect(one, "recall-word", "revealed"), "miss");
const duplicate = finish([one, { ...one }], () => "correct");
assert.equal(duplicate.allMeaningIds.length, 1);
const fresh = p.createPracticeSession([one]);
const started = p.getNextPracticePrompt(fresh);
assert.equal(started.session.attempts.length, 0, "Opening then exiting a question records no learning result");
assert.equal(started.session.clearedMeaningIds.length, 0);
console.log("PASS: Practice queue, one-meaning eligibility, exact-sense identity, bounded misses, duplicate ids and no result before answering (20 completed session scenarios).");

const collection = Array.from({ length: 13 }, (_, i) => fixture(i));
let completed = [];
for (const size of [5, 5, 3]) {
  const round = p.createPracticeRound(collection, completed, () => 0.5);
  assert.equal(round.allMeaningIds.length, size);
  assert.equal(round.meanings.length, 13, "Keep the full real distractor pool");
  assert.deepEqual(round.waitingMeaningIds, [], "Never auto-start the next round");
  assert.ok(round.allMeaningIds.every(id => !completed.includes(id)));
  const ended = finish(collection, () => "revealed", round);
  assert.equal(p.getSessionOutstandingCount(ended), size, "Only this round's misses count as outstanding");
  completed = [...completed, ...round.allMeaningIds];
}
assert.equal(new Set(completed).size, 13);
assert.equal(p.getNextPracticePrompt(p.createPracticeRound(collection, completed)), null);
assert.equal(p.createPracticeRound([one]).allMeaningIds.length, 1);
const reviewFirst = collection.map((item, i) => ({ ...item, hasPracticed: i === 12, needsAnotherLook: i === 12 }));
assert.equal(p.createPracticeRound(reviewFirst, [], () => 0.5).allMeaningIds[0], reviewFirst[12].id);
const changedCollection = [...collection.slice(1), fixture(99)];
assert.deepEqual(p.createPracticeRound(changedCollection, completed).allMeaningIds, ["test:sense:99"]);
console.log("PASS: short rounds 5/5/3, no repeats even after misses, priority, added/removed items and one-meaning round.");
