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

// ---- A2. Reading Meaning Organization POC: plain meanings vs phrase-labelled senses (presentation only) ---------------
{
  const mix = [
    { id: "p1", lemma: "keep", partOfSpeech: "verb", definition: "plain 1" },
    { id: "x1", lemma: "keep", partOfSpeech: "verb", definition: "up 1", phrase: "keep up" },
    { id: "p2", lemma: "keep", partOfSpeech: "verb", definition: "plain 2" },
    { id: "x2", lemma: "keep", partOfSpeech: "verb", definition: "on 1", phrase: "keep on" },
    { id: "x3", lemma: "keep", partOfSpeech: "verb", definition: "up 2", phrase: "keep up" },
    { id: "n1", lemma: "keep", partOfSpeech: "noun", definition: "plain noun" },
  ];
  const o = sc.organizeChoices(mix, true);
  check("organize: plain list is the preferred-POS own meanings only, in ranked order; the other POS is Other uses", o.plain.map((x) => x.id).join() === "p1,p2" && o.otherUses.length === 1 && o.otherUses[0].partOfSpeech === "noun" && o.otherUses[0].senses.map((x) => x.id).join() === "n1");
  check("organize: expressions hold every phrase-labelled sense; plain + other uses + expressions is exactly the candidate set", o.expressions.map((x) => x.id).join() === "x1,x2,x3" && (() => { const all = [...o.plain, ...o.otherUses.flatMap((g) => g.senses), ...o.expressions].map((x) => x.id); return all.length === mix.length && new Set(all).size === mix.length && mix.every((x) => all.includes(x.id)); })());
  check("organize: expressions are grouped by their own phrase label", JSON.stringify(sc.groupByPhrase(o.expressions).map((g) => [g.phrase, g.senses.map((x) => x.id)])) === JSON.stringify([["keep up", ["x1", "x3"]], ["keep on", ["x2"]]]));
  check("organize: Show-more counts only the preferred group (2 senses: nothing to reveal)", sc.windowOf(o.plain).remaining === 0 && sc.windowOf(o.plain).shown.length === 2);
  const many = [...Array.from({ length: 6 }, (_, i) => ({ id: "q" + i, lemma: "keep", partOfSpeech: "verb", definition: "d" })), ...Array.from({ length: 40 }, (_, i) => ({ id: "e" + i, lemma: "keep", partOfSpeech: "verb", definition: "d", phrase: "keep up" }))];
  const om = sc.organizeChoices(many, true);
  check("organize: 46 candidates = 6 plain (4 shown, 2 more) + 40 expressions, all reachable", om.plain.length === 6 && om.expressions.length === 40 && sc.windowOf(om.plain).remaining === 2 && sc.windowOf(om.plain, 1).remaining === 0);
  check("organize: a multi-word target is NOT split (whole list, own meanings)", (() => { const unit = [{ id: "u1", lemma: "keep up", partOfSpeech: "phrase", definition: "a", phrase: "keep up" }, { id: "u2", lemma: "keep up", partOfSpeech: "phrase", definition: "b" }]; const r = sc.organizeChoices(unit, true); return r.expressions.length === 0 && r.otherUses.length === 0 && r.plain.length === 2; })());
  check("organize: a multi-word selection span is NOT split", sc.organizeChoices(mix, false).expressions.length === 0 && sc.organizeChoices(mix, false).plain.length === mix.length && sc.organizeChoices(mix, false).otherUses.length === 0);
  check("organize: no plain sense -> falls back to the whole list (never an empty Meanings)", (() => { const onlyX = mix.filter((x) => x.phrase); const r = sc.organizeChoices(onlyX, true); return r.plain.length === onlyX.length && r.expressions.length === 0; })());
  check("organize: no phrase-labelled sense and one POS -> unchanged, no Other uses", sc.organizeChoices(fake(5), true).expressions.length === 0 && sc.organizeChoices(fake(5), true).otherUses.length === 0 && sc.organizeChoices(fake(5), true).plain.length === 5);
  {
    // POS organization: a presentation priority. A wrong preferred POS must cost navigation only, never a meaning.
    const pos = [
      ...Array.from({ length: 3 }, (_, i) => ({ id: "v" + i, lemma: "charge", partOfSpeech: "verb", definition: "v" })),
      ...Array.from({ length: 11 }, (_, i) => ({ id: "n" + i, lemma: "charge", partOfSpeech: "noun", definition: "n" })),
      { id: "v3", lemma: "charge", partOfSpeech: "verb", definition: "v" },
      { id: "x0", lemma: "charge", partOfSpeech: "verb", definition: "x", phrase: "charge up" },
    ];
    const r = sc.organizeChoices(pos, true);
    check("POS: the lead POS group is first; relative rank inside each group is preserved", r.plain.map((x) => x.id).join() === "v0,v1,v2,v3" && r.otherUses[0].senses.map((x) => x.id).join() === Array.from({ length: 11 }, (_, i) => "n" + i).join());
    check("POS: grouping never changes the candidate set (every sense reachable exactly once)", (() => { const all = [...r.plain, ...r.otherUses.flatMap((g) => g.senses), ...r.expressions].map((x) => x.id); return all.length === pos.length && new Set(all).size === pos.length; })());
    check("POS: the other group is fully reachable through its own Show more", (() => { const g = r.otherUses[0].senses; let k = 0; while (sc.windowOf(g, k).remaining > 0) k++; return k === 1 && sc.windowOf(g, k).shown.length === 11; })());
    check("POS: expression grouping is independent of POS grouping", r.expressions.map((x) => x.id).join() === "x0");
    const wrong = sc.organizeChoices([{ id: "lv", lemma: "leave", partOfSpeech: "verb", definition: "d" }, { id: "ln", lemma: "leave", partOfSpeech: "noun", definition: "d" }], true);
    check("POS: a wrong preferred POS still leaves the other-POS sense reachable (Other uses)", wrong.plain.map((x) => x.id).join() === "lv" && wrong.otherUses[0].senses.map((x) => x.id).join() === "ln");
    check("POS: a single-POS lookup shows no Other uses", sc.organizeChoices(pos.filter((x) => x.partOfSpeech === "verb" && !x.phrase), true).otherUses.length === 0);
  }
  const keepSentence = "People keep records of what happens in the city every year.";
  const real = await uncertain("keep", keepSentence);
  if (real.status === "uncertain") {
    const ro = sc.organizeChoices(real.candidates, true);
    check("organize (real MW keep): every retained candidate is in plain, other uses or expressions", ro.plain.length + ro.otherUses.reduce((n, g) => n + g.senses.length, 0) + ro.expressions.length === real.candidates.length && ro.expressions.every((x) => x.phrase) && ro.plain.every((x) => !x.phrase) && ro.expressions.length > 0);
  } else check("organize (real MW keep): lookup was not uncertain here (resolver untouched)", true);
}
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
const listView = chooser.slice(chooser.lastIndexOf(String.fromCharCode(10) + "  return ("));
const row = panel.slice(panel.indexOf("function DictionaryMeaning"), panel.indexOf("export interface LookupUnit"));
check("7. definitions are readable immediately, without a chosen state", !chooser.includes("setChosenId") && listView.includes("<DictionaryMeaning") && row.includes("readingGloss(sense).text"));
check("7. each definition has its own explicit Add and neutral provenance", row.includes('label="Add this meaning"') && row.includes('data-sense-origin="learner-selected"') && !row.includes("Meaning here") && !row.includes("primary-subtle"));
check("7. all three candidate groups save the exact sense as learner-selected", (chooser.match(/onAdd\(sense, candidates\.filter\(\(other\) => other\.id !== sense\.id\), "learner-selected"\)/g) || []).length === 3);
check("7. saving leaves the other candidates visible", !chooser.includes("if (chosen)") && !chooser.includes("Your choice"));
check("heading: canonical form does not erase the encountered surface", panel.includes("In the reading: “{selection.surface}”") && chooser.includes("word={headingWord}"));
check("uncertain wording is a neutral `Meanings` list, not a graded question or a Wordly-is-unsure prompt", !chooser.includes("Which meaning fits") && listView.includes(">Meanings</p>") && !/isn’t sure|Pick the one you mean|Possible meanings from the dictionary/.test(listView) && !listView.includes(">Meaning here<"));
check("no-definition form: shortened copy, no invented meaning", panel.includes("Listed under “{derived.parent.word}”; no separate definition is available.") && !panel.includes("gives it no separate meaning"));
check("10. uncertainty uses no success or error colour", !/(?:text|bg|border|ring)-(?:green|red|emerald|rose|success|destructive|danger|error|warning)/.test(chooser));
check("4. the chooser can reveal the remaining meanings (every candidate reachable)", listView.includes("choiceWindow") === false && chooser.includes("windowOf(plain, reveals)") && /Show \{next\} more meaning/.test(listView) && chooser.includes("setReveals"));
check("4. the Dictionary link no longer stands in for hidden meanings", !panel.includes("More meanings in Dictionary"));
check("9. the resolver-confirmed panel still says `Meaning here`", /Meaning here<\/p>[\s\S]{0,400}sense\.definition/.test(panel.slice(panel.indexOf("const { sense } = unit;"))));

// ---- D. origins at the Reading boundary ---------------------------------------------------------------------------
const session = lf(readFileSync(resolve(ROOT, "src/components/prototype/reading-session.tsx"), "utf8"));
check("8. authored Context Support stays authored (not demoted, not called context-resolved)", /sense: supported\.sense, alternatives: supported\.others, origin: "authored"/.test(session));
check("9. a resolver-confirmed lookup stays context-resolved", /sense: outcome\.primary, alternatives: outcome\.alternatives, origin: "context-resolved"/.test(session));
check("8. addMeaning keeps the pick's own origin before the lookup's", /chosenOrigin \?\? unit\?\.origin/.test(session));

check("panel: Other uses and Expressions are separate collapsed reference sections outside the Meanings window", chooser.includes("organizeChoices(candidates,") && chooser.includes("data-other-uses") && chooser.includes("data-expressions") && chooser.includes("showOtherUses") && chooser.includes("showExpressions") && chooser.includes("windowOf(plain, reveals)"));
// ---- E. Single Unresolved Meaning POC: the singular state is decided by the FULL retained candidate count ----------------
{
  const at = chooser.indexOf("if (candidates.length === 1) {");
  const single = at < 0 ? "" : chooser.slice(at, chooser.indexOf("\n  return (", at));
  check("single: the state is keyed on the full candidates array, not a window/group/plain length", at > 0 && !/(?:choices|plain|shown|otherUses|expressions)\.length === 1/.test(chooser) && chooser.indexOf("organizeChoices(candidates,") < at);
  check("single: neutral `Meaning` + Add, no chooser/`Your choice`/`Meaning here`/not-sure note/change link", />Meaning<\/p>/.test(single) && single.includes('label="Add this meaning"') && !/Your choice|Meaning here|Meanings<|couldn’t tell|Choose a different meaning|setChosenId/.test(single));
  check("single: Add saves the exact candidate as learner-selected with no alternatives", single.includes('onAdd(only, [], "learner-selected")'));
  // Organization still reports every sense for these shapes, so none may enter the singular state (candidates.length >= 2).
  const oneOther = sc.organizeChoices([{ id: "a", lemma: "x", partOfSpeech: "verb", definition: "d" }, { id: "b", lemma: "x", partOfSpeech: "noun", definition: "d" }], true);
  check("single: one preferred-POS meaning + Other uses is a 2-candidate lookup (plain length 1 is not singular)", oneOther.plain.length === 1 && oneOther.otherUses.length === 1);
  const oneExpr = sc.organizeChoices([{ id: "a", lemma: "x", partOfSpeech: "verb", definition: "d" }, { id: "b", lemma: "x", partOfSpeech: "verb", definition: "d", phrase: "x up" }], true);
  check("single: one plain meaning + expression is a 2-candidate lookup (plain length 1 is not singular)", oneExpr.plain.length === 1 && oneExpr.expressions.length === 1);
}
console.log(`\nchooser:${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
