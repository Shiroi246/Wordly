// Focused checks for Practice POC 1 — Clean First Retrieval.
//
//   npm run test:practice-day0
//
// Reading → selection → Day 0 Practice (Understand bypassed, code kept). Day 0 = exactly one Word → Meaning
// question per saved meaning. Day 2 unchanged. Offline.
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
const ses = await import(pathToFileURL(resolve(ROOT, "src/lib/reading/session.ts")).href);
import { mkdirSync, writeFileSync } from "node:fs";
import ts from "typescript";
// practice.ts imports a .tsx data module (only `urbanWords`, distractor fallback) that the script loader cannot
// resolve; transpile a cache copy with that one import stubbed. The Day 0 / Day 2 planners are untouched.
const src = readFileSync(resolve(ROOT, "src/lib/reading/practice.ts"), "utf8").replace('import { urbanWords } from "@/data/urban-transport";', "const urbanWords = [];");
const src2 = src.replace('from "./session"', 'from "@/lib/reading/session"');
const cacheDir = resolve(ROOT, "node_modules/.cache/wordly-scripts");
mkdirSync(cacheDir, { recursive: true });
const cached = resolve(cacheDir, "practice-day0-check-practice.mjs");
writeFileSync(cached, ts.transpileModule(src2, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
const pr = await import(pathToFileURL(cached).href);

let failed = 0;
const check = (name, ok, detail) => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : ` — ${detail ?? ""}`}`); if (!ok) failed += 1; };

const mk = (n, word, pos) => ses.sessionMeaningFor({ sentence: `The ${word} was clear.`, span: [1, 1] }, { id: `mw:${word}:${pos}:${n}`, lemma: word, partOfSpeech: pos, definition: `definition of ${word} number ${n}` }, []);
const meanings = [mk(1, "alpha", "noun"), mk(1, "bravo", "noun"), mk(1, "charlie", "adjective"), mk(1, "delta", "verb"), mk(2, "echo", "noun")];

for (const count of [1, 2, 3, 5]) {
  const set = meanings.slice(0, count);
  const picks = pr.chooseDay0Tasks(set);
  const tasks = pr.planPractice(set);
  check(`Day 0 (${count} saved): exactly one question per saved meaning, in order`, picks.length === count && tasks.length === count && tasks.every((t, i) => t.meaning.id === set[i].id));
  check(`Day 0 (${count} saved): every question is Word → Meaning (choice, exact-sense answer key)`, tasks.every((t) => t.kind === "word-to-meaning" && Array.isArray(t.options) && t.options[t.answerIndex] === t.gloss));
}
check("Day 0: no meaning-to-word / context / sentence-use task for any index", pr.planPractice(meanings).every((t) => t.kind === "word-to-meaning"));

const day2 = pr.chooseDay2Tasks(meanings);
check("Day 2 unchanged: still one task per meaning and still delayed recall (meaning → word) for meanings with no controlled new context", day2.length === meanings.length && day2.every((p) => p.kind === "meaning-to-word"));

const session = readFileSync(resolve(ROOT, "src/components/prototype/reading-session.tsx"), "utf8");
const stages = readFileSync(resolve(ROOT, "src/components/prototype/learning-stages.tsx"), "utf8");
const flat = session.replace(/\s+/g, " ");
const begin = flat.slice(flat.indexOf("const beginPractice"), flat.indexOf("const beginPractice") + 90);
check("Reading session: beginPractice sends every saved meaning straight to Day 0 Practice (no Selection hop, no Understand, no minimum count)", begin.includes('setActive(savedIds); setStep("practice");') && !begin.includes('"select"') && !begin.includes('"understand"') && !flat.includes("beginSelection"));
check("Reading session: both Reading CTAs use beginPractice; no saved meanings still finishes", flat.includes("onPractice={beginPractice}") && flat.includes('savedItems.length === 0 ? () => { setSelection(null); setStep("finished"); } : beginPractice'));
check("Reading session: Practice back returns to Questions if they were opened, otherwise Reading (never the obsolete Selection)", flat.includes('const backFromPractice = () => setStep(questionsOpened ? "questions" : "read");') && flat.includes("<PracticeStep tasks={tasks} {...shell} onBack={backFromPractice}"));
check("Selection component remains in code (kept for experimentation), unused by this flow", flat.includes("function Selection("));
check("Understand code still exists (not deleted, not redesigned)", /export function UnderstandStep/.test(stages) && /step === "understand"/.test(session) && /UnderstandStep/.test(session));
check("Day 2 entry is unchanged (done → day2 via onStartDay2)", /onStartDay2=\{\(\) => setStep\("day2"\)\}/.test(session));

// ---- exact-sense source-example continuity (in-memory, Reading session only) ----------------------------------------------------------------
{
  const INDEP = "Both teams worked out the answers independently.";
  const sense = (over) => ({ id: "wikt:independently:adv:0506322a", lemma: "independently", partOfSpeech: "adverb", definition: "In an independent manner.", source: { provider: "wiktionary", entry: "independently", url: "u", license: "CC BY-SA 4.0", licenseUrl: "l" }, example: INDEP, ...over });
  const at = (sentence, word) => ({ sentence, span: [sentence.toLowerCase().replace(/[.,]/g, "").split(" ").indexOf(word), sentence.toLowerCase().replace(/[.,]/g, "").split(" ").indexOf(word)] });
  const tgt = at("They work independently of each other.", "independently");
  const m = ses.sessionMeaningFor(tgt, sense(), []);
  check("continuity 1: a compatible exact-sense source example survives sessionMeaningFor (independently fixture)", m.sourceExample === INDEP, JSON.stringify(m.sourceExample));
  const day0 = pr.buildTask("word-to-meaning", m, [m]);
  check("continuity 2: Day 0 feedback uses the source example when no curated example exists", day0.example === INDEP, JSON.stringify(day0.example));
  const day2 = pr.buildTask("meaning-to-word", m, [m]);
  check("continuity 3: Day 2 uses the same source example through shared buildTask", day2.example === INDEP, JSON.stringify(day2.example));
  const cur = ses.sessionMeaningFor(at("Many were reluctant to leave.", "reluctant"), sense({ id: "prototype:reluctant:adj:1", lemma: "reluctant", partOfSpeech: "adjective", example: "A different dictionary example of reluctant." }), []);
  check("continuity 4: a curated PRACTICE_GLOSSES example wins over the source example", cur.sourceExample === "A different dictionary example of reluctant." && pr.buildTask("word-to-meaning", cur, [cur]).example === "Many residents are reluctant to give up their cars.");
  const same = ses.sessionMeaningFor(at(INDEP, "independently"), sense(), []);
  check("continuity 5: the Reading sentence itself is not carried as sourceExample", !("sourceExample" in same));
  const infl = ses.sessionMeaningFor(at("It is greater than before.", "greater"), sense({ id: "mw:great:adjective:1", lemma: "great", partOfSpeech: "adjective", example: "All creatures great and small.", source: undefined }), []);
  check("continuity 6: an example lacking the encountered inflected form is not carried", !("sourceExample" in infl));
  const inflOk = ses.sessionMeaningFor(at("It is greater than before.", "greater"), sense({ id: "mw:great:adjective:1", lemma: "great", partOfSpeech: "adjective", example: "A greater good was served.", source: undefined }), []);
  check("continuity 6b: an example that does contain the encountered form is carried", inflOk.sourceExample === "A greater good was served.");
  const none = ses.sessionMeaningFor(tgt, sense({ example: undefined }), []);
  check("continuity 7: a sense with no example has none, and its feedback has none", !("sourceExample" in none) && pr.buildTask("word-to-meaning", none, [none]).example === undefined);
  const item = ses.savedItemFor(m, "2026-01-01");
  check("continuity 8/9: SavedWordItem.example stays the encounter sentence and sourceExample is not persisted", item.example === tgt.sentence && !("sourceExample" in item) && !JSON.stringify(item).includes(INDEP));
  const bare = ses.sessionMeaningFor(tgt, sense({ example: undefined }), []);
  check("continuity 10: id, definition, source and origin are unchanged by the example", m.id === bare.id && m.definition === bare.definition && JSON.stringify(m.source) === JSON.stringify(bare.source) && m.word === bare.word && JSON.stringify(ses.savedItemFor(m, "d")) === JSON.stringify(ses.savedItemFor(bare, "d")));
  const su = ses.sessionMeaningFor(at("Many were reluctant to leave.", "reluctant"), sense({ id: "prototype:reluctant:adj:1", lemma: "reluctant", partOfSpeech: "adjective", example: "A different dictionary example of reluctant." }), []);
  check("continuity 11: sentence-use keeps its controlled SENTENCE_USE example", pr.buildTask("sentence-use", su, [su]).example === "I’m reluctant to buy a new car because it is too expensive.");
  const legacy = mk(1, "alpha", "noun");
  check("continuity 12: a legacy session meaning without sourceExample behaves as before (no example, no new field)", !("sourceExample" in legacy) && pr.buildTask("word-to-meaning", legacy, [legacy]).example === undefined);
}

if (failed) { console.log(`\n${failed} check(s) failed.`); process.exit(1); }
console.log("\nAll Day 0 POC checks passed.");
