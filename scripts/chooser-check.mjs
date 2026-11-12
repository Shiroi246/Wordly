// Uncertainty and chooser semantics (Batch 2E).
//
//   node scripts/chooser-check.mjs        (npm run test:chooser)
//
// Invariants:
//   1. Learner interaction cannot increase Wordly's semantic confidence. A sense the learner picks from an unresolved
//      candidate set is a learner-selected sense, never `Meaning here`.
//   2. Presentation limits must not make retained plausible senses inaccessible.
//
// Logic is tested directly on real captured Merriam-Webster data (offline, no AI). The panel is a .tsx component the
// Node loader cannot import, so its semantics are checked from its source here and rendered in the browser checks
// (npm run check:reading-uncertainty).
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
globalThis.fetch = async (url) => {
  const key = decodeURIComponent(String(url).split("/json/")[1].split("?")[0]).toLowerCase();
  return new Response(JSON.stringify(key in base ? base[key] : []), { status: 200 });
};

const href = (path) => pathToFileURL(resolve(ROOT, path)).href;
const mw = await import(href("src/lib/dictionary/mw.ts"));
const cs = await import(href("src/lib/reading/context-sense.ts"));
const sc = await import(href("src/lib/reading/sense-choices.ts"));
const ses = await import(href("src/lib/reading/session.ts"));

let pass = 0, fail = 0;
const check = (name, ok, detail = "") => { if (ok) pass++; else { fail++; console.log(`FAIL  ${name} ${detail}`); } };

const uncertain = async (word, sentence) => {
  const r = await mw.lookupDictionaryForm(word);
  const words = cs.sentenceWords(sentence).map((w) => w.toLowerCase());
  return cs.resolveContextSenseOutcome({ surface: word, sentence, wordIndex: words.indexOf(word), entries: r.entries });
};

// ---- A. candidate coverage ----------------------------------------------------------------------------------------
const fake = (n) => Array.from({ length: n }, (_, i) => ({ id: `mw:w:noun:${i + 1}`, lemma: "w", partOfSpeech: "noun", definition: `sense ${i + 1}` }));

// 1. At or under the first-window size: everything is shown, nothing to reveal.
for (const n of [1, 3, sc.MAX_SENSE_CHOICES]) {
  const w = sc.choiceWindow(fake(n));
  check(`${n} candidates: all shown at once`, w.shown.length === n && w.remaining === 0 && w.next === 0);
}
// 2. Over the window: the first few are shown and the rest are reported, not dropped.
{
  const w = sc.choiceWindow(fake(26));
  check("26 candidates: only the first window is shown", w.shown.length === sc.MAX_SENSE_CHOICES && w.remaining === 26 - sc.MAX_SENSE_CHOICES);
}
// 3/4. Every candidate is reachable after enough "Show more meanings", with no duplicate and none dropped.
for (const n of [5, 12, 26, 165]) {
  const candidates = fake(n);
  let reveals = 0;
  while (sc.choiceWindow(candidates, reveals).remaining > 0) reveals++;
  const ids = sc.choiceWindow(candidates, reveals).shown.map((s) => s.id);
  check(`${n} candidates: all reachable, none dropped or repeated`, ids.length === n && new Set(ids).size === n && candidates.every((s) => ids.includes(s.id)), `(reveals ${reveals})`);
  check(`${n} candidates: reveal count is bounded (${reveals})`, reveals <= Math.ceil((n - sc.MAX_SENSE_CHOICES) / sc.MORE_SENSE_CHOICES));
}
check("rankedChoices keeps the favoured group first and drops nothing", (() => {
  const mixed = [{ id: "a", lemma: "x", partOfSpeech: "verb" }, { id: "b", lemma: "x", partOfSpeech: "noun" }, { id: "c", lemma: "x", partOfSpeech: "verb" }];
  return sc.rankedChoices(mixed).map((s) => s.id).join() === "a,c,b";
})());

// Real chooser data: the cases the audit found, through the generic mechanism (no word-specific code).
const counts = await uncertain("counts", "What counts is where different groups live, whether they own cars, and whether they have a good bus or train service to switch to.");
const charges = await uncertain("charges", "Charges also tempt people to look for ways round them.");
for (const [name, outcome, needed] of [["counts", counts, "mw:count:verb:7"], ["charges", charges, "mw:charge:noun:4"]]) {
  check(`${name}: uncertain with many candidates`, outcome.status === "uncertain" && outcome.candidates.length > sc.MAX_SENSE_CHOICES, JSON.stringify(outcome.status));
  const first = sc.choiceWindow(outcome.candidates).shown.map((s) => s.id);
  check(`${name}: the needed sense (${needed}) is NOT in the first window (the cap really hid it)`, !first.includes(needed));
  let reveals = 0;
  while (sc.choiceWindow(outcome.candidates, reveals).remaining > 0) reveals++;
  check(`${name}: the needed sense is reachable by revealing more`, sc.choiceWindow(outcome.candidates, reveals).shown.some((s) => s.id === needed));
  check(`${name}: every resolver candidate is reachable`, sc.choiceWindow(outcome.candidates, reveals).shown.length === outcome.candidates.length);
}

// ---- B. a learner's pick is not Wordly's confidence ----------------------------------------------------------------
const sentence = "What counts is where different groups live, whether they own cars, and whether they have a good bus or train service to switch to.";
const target = { sentence, span: [1, 1] };
const pick = counts.candidates.find((s) => s.id === "mw:count:verb:7");
const others = counts.candidates.filter((s) => s.id !== pick.id);
const learner = ses.sessionMeaningFor(target, pick, others, undefined, "learner-selected");
const resolvedStyle = ses.sessionMeaningFor(target, pick, others, undefined, "context-resolved");
const none = ses.sessionMeaningFor(target, pick, others);
check("5. a learner pick preserves the exact sense identity (id, word, POS, definition)", learner.id === "mw:count:verb:7" && learner.word === pick.lemma && learner.partOfSpeech === pick.partOfSpeech && learner.definition === pick.definition);
check("6. the pick carries origin `learner-selected` and never `context-resolved`", learner.origin === "learner-selected" && resolvedStyle.origin === "context-resolved" && learner.origin !== resolvedStyle.origin);
check("6. origin does not alter the learning target (same id, sentence, span, other senses)", JSON.stringify({ ...learner, origin: 0 }) === JSON.stringify({ ...resolvedStyle, origin: 0 }));
check("6. no origin is invented for curated content", !("origin" in none));
check("6. choosing does not change the resolver outcome (it is a pure function of the sentence)", JSON.stringify(await uncertain("counts", sentence)) === JSON.stringify(counts));
// Batch 2F: the origin IS persisted now (this check anticipated it); the exact sense and encounter stay identical.
check("6. Save persists the same exact sense whatever the origin; only the recorded origin differs", (() => {
  const a = ses.savedItemFor(learner, "2026-01-01"), b = ses.savedItemFor(resolvedStyle, "2026-01-01");
  const { senseOrigin: oa, ...restA } = a, { senseOrigin: ob, ...restB } = b;
  return JSON.stringify(restA) === JSON.stringify(restB) && oa === "learner-selected" && ob === "context-resolved";
})());

// ---- C. the panel: what the learner sees --------------------------------------------------------------------------
const lf = (text) => text.split("\r\n").join("\n");
const panel = lf(readFileSync(resolve(ROOT, "src/components/prototype/reading-panel.tsx"), "utf8"));
const from = panel.indexOf("function UncertainSenseChooser");
const chooser = panel.slice(from, panel.indexOf("/** Secondary, reference-only relatives", from));
const chosenView = chooser.slice(chooser.indexOf("if (chosen) return ("), chooser.lastIndexOf("  return ("));
const listView = chooser.slice(chooser.lastIndexOf("  return ("));
check("7. the learner-selected state is not the `Meaning here` look or label", chosenView.length > 0 && !/>\s*Meaning here\s*</.test(chosenView) && !chosenView.includes("primary-subtle") && chosenView.includes("Your choice") && chosenView.includes('data-sense-origin="learner-selected"'));
check("7. the learner-selected state says Wordly could not confirm it (the unresolved lookup stays visible)", /couldn’t tell from the sentence/.test(chosenView));
check("7. saving a pick passes origin `learner-selected`", chosenView.includes("onAdd(chosen, ") && chosenView.includes('"learner-selected")'));
check("7. the way back to the other candidates stays", chosenView.includes("Choose a different meaning"));
check("uncertain wording is a neutral `Meanings` list, not a graded question or a Wordly-is-unsure prompt", !chooser.includes("Which meaning fits") && listView.includes(">Meanings</p>") && !/isn’t sure|Pick the one you mean|Possible meanings from the dictionary/.test(listView) && !listView.includes(">Meaning here<"));
check("no-definition form: shortened copy, no invented meaning", panel.includes("Listed under “{derived.parent.word}”; no separate definition is available.") && !panel.includes("gives it no separate meaning"));
check("10. uncertainty uses no success or error colour", !/(?:text|bg|border|ring)-(?:green|red|emerald|rose|success|destructive|danger|error|warning)/.test(chooser));
check("4. the chooser can reveal the remaining meanings (every candidate reachable)", listView.includes("choiceWindow") === false && chooser.includes("choiceWindow(candidates, reveals)") && /Show \{next\} more meaning/.test(listView) && chooser.includes("setReveals"));
check("4. the Dictionary link no longer stands in for hidden meanings", !panel.includes("More meanings in Dictionary"));
check("9. the resolver-confirmed panel still says `Meaning here`", /Meaning here<\/p>[\s\S]{0,400}sense\.definition/.test(panel.slice(panel.indexOf("const { sense, alternatives } = unit;"))));

// ---- D. origins at the Reading boundary ---------------------------------------------------------------------------
const session = lf(readFileSync(resolve(ROOT, "src/components/prototype/reading-session.tsx"), "utf8"));
check("8. authored Context Support stays authored (not demoted, not called context-resolved)", /sense: supported\.sense, alternatives: supported\.others, origin: "authored"/.test(session));
check("9. a resolver-confirmed lookup stays context-resolved", /sense: outcome\.primary, alternatives: outcome\.alternatives, origin: "context-resolved"/.test(session));
check("8. addMeaning keeps the pick's own origin before the lookup's", /chosenOrigin \?\? unit\?\.origin/.test(session));

console.log(`\nchooser: ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
