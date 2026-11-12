// Sole candidate vs grammatical contradiction (sense layer).
//
//   node scripts/pos-contradiction-check.mjs        (npm run test:pos)
//
// Source monosemy may support confidence only when strong contextual grammatical evidence does not contradict the surviving
// sense. Form filtering keeps only entries whose inflection list names the clicked form: MW lists "voting" only under the VERB
// "vote", so the noun senses of "vote" are filtered out even in a sentence that plainly uses the noun, and the lone verb sense
// used to resolve as a sole candidate. Grammatical evidence is a VETO here: filtered senses of a part of speech that has at least
// the evidence the resolver itself needs to choose a group (minGroupMargin) and beats every survivor become candidates again.
// It never proves an exact sense, and it does not touch a sole candidate the context does not contradict.
//
// Offline, real captured Merriam-Webster data. The words are NOT from the sealed holdout.
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
delete process.env.ANTHROPIC_API_KEY;
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";
const readJson = (path) => { try { return JSON.parse(readFileSync(resolve(ROOT, path), "utf8")); } catch { return {}; } };
const base = Object.assign({}, ...["benchmarks/lexical/mw-raw.json", "benchmarks/lexical/mw-units.json", "benchmarks/semantic-target/mw-captures.json", "benchmarks/context-support/mw-captures.json", "benchmarks/semantic-safety/mw-captures.json"].map(readJson));
const missing = new Set();
globalThis.fetch = async (url) => {
  const key = decodeURIComponent(String(url).split("/json/")[1].split("?")[0]).toLowerCase();
  if (!(key in base)) { missing.add(key); return new Response("[]", { status: 200 }); }
  return new Response(JSON.stringify(base[key]), { status: 200 });
};
const href = (path) => pathToFileURL(resolve(ROOT, path)).href;
const mw = await import(href("src/lib/dictionary/mw.ts"));
const cs = await import(href("src/lib/reading/context-sense.ts"));

let pass = 0, fail = 0;
const check = (name, ok, detail = "") => { if (ok) pass++; else { fail++; console.log(`FAIL  ${name} ${detail}`); } };
const outcome = async (word, sentence) => {
  const r = await mw.lookupDictionaryForm(word);
  const words = cs.sentenceWords(sentence).map((w) => w.toLowerCase());
  return { entries: r.entries, o: cs.resolveContextSenseOutcome({ surface: word, sentence, wordIndex: words.indexOf(word), entries: r.entries }) };
};
const candidates = (o) => (o.status === "resolved" ? [o.primary, ...o.alternatives] : o.candidates);
const pos = (list) => new Set(list.map((s) => s.partOfSpeech));

// ---- 1. the class: a noun use whose noun senses form filtering removed -----------------------------------------------------------------
for (const [word, lemma, sentence] of [
  ["voting", "vote", "Voting has become easier since the rules changed."],
  ["hosting", "host", "Hosting is expensive for small websites."],
  ["mentoring", "mentor", "Mentoring has helped many new teachers stay in the job."],
  ["lobbying", "lobby", "Lobbying has grown into a large industry."],
  ["tutoring", "tutor", "Tutoring can close the gap for struggling students."],
]) {
  const { entries, o } = await outcome(word, sentence);
  const filtered = cs.flattenSenses(entries).filter((s) => s.formMatch !== false);
  check(`${word}: (precondition) form filtering leaves only verb senses (the class)`, pos(filtered).size === 1 && pos(filtered).has("verb"), [...pos(filtered)].join());
  check(`${word}: the lone verb sense is NOT resolved against a clearly nominal context`, o.status === "uncertain", o.status === "resolved" ? o.primary.id : "");
  check(`${word}: the noun senses of ${lemma} are candidates again (nothing the grammar supports was discarded)`, pos(candidates(o)).has("noun") && pos(candidates(o)).has("verb"), [...pos(candidates(o))].join());
}

// ---- 2. verb uses are untouched: the veto needs the CONTEXT to contradict the survivors ------------------------------------------------
for (const [word, sentence] of [["voting", "They are voting on the proposal tomorrow."], ["mentoring", "She is mentoring a new teacher this year."], ["hosting", "We are hosting the conference next spring."]]) {
  const { entries, o } = await outcome(word, sentence);
  const filtered = cs.flattenSenses(entries).filter((s) => s.formMatch !== false);
  check(`${word} (verb use): no noun sense is restored; the candidates are exactly what form filtering left`, candidates(o).length === filtered.length && pos(candidates(o)).size === 1, `${candidates(o).length} vs ${filtered.length}`);
}

// ---- 3. a sole candidate the context does NOT contradict still resolves (source monosemy is preserved) ---------------------------------
for (const [word, sentence] of [
  ["expensive", "If services are expensive, inconvenient, or poorly connected, residents may remain reluctant to change their travel habits."],
  ["often", "Support for new charges is often low at first, but it tends to grow when people understand the purpose."],
  ["urban", "Urban planners are also paying greater attention to the places where people live."],
]) {
  const { o } = await outcome(word, sentence);
  check(`${word}: a monosemous word with no contradicting context still resolves`, o.status === "resolved" && candidates(o).length === 1, o.status);
}

// ---- 4. the veto is a veto, never proof ------------------------------------------------------------------------------------------------------
{
  const { o } = await outcome("voting", "Voting has become easier since the rules changed.");
  check("the restored senses are NOT resolved on grammar alone (no sense evidence, no `Meaning here`)", o.status === "uncertain");
  const src = readFileSync(resolve(ROOT, "src/lib/reading/context-sense.ts"), "utf8").split("\r\n").join("\n");
  check("it reuses the resolver's own minimum for choosing a group (no new tuned constant)", /posScores\[sense\.partOfSpeech\] \?\? 0\) >= minGroupMargin/.test(src));
  check("only senses removed by FORM filtering are eligible (proper-noun filtering and other filters are untouched)", /sense\.formMatch === false && !\(sense\.proper && tokenIsLowercase\)/.test(src));
}
check("no capture was missing", missing.size === 0, [...missing].join(", "));
console.log(`\npos-contradiction: ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
