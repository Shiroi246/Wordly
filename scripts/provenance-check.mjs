// Save provenance and downstream propagation (Batch 2F).
//
//   node scripts/provenance-check.mjs        (npm run test:provenance)
//
// Invariant: saving an exact sense records what the learner chose to KEEP. It does not retroactively prove that
// Wordly resolved that sense from the Reading context. Provenance and claims change; learning access does not.
//
// Logic is run for real (offline, real captured Merriam-Webster data, a shimmed localStorage for the persistence
// layer). The surfaces are .tsx components the Node loader cannot import, so their wording is checked from source here
// and rendered in the browser checks (npm run check:reading-uncertainty / check:reading-questions).
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
delete process.env.ANTHROPIC_API_KEY;
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";

// --- a shimmed browser storage, so the REAL persistence module (guest-storage.ts) runs ---
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => void store.set(k, String(v)), removeItem: (k) => void store.delete(k) };
globalThis.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; } };

const readJson = (path) => { try { return JSON.parse(readFileSync(resolve(ROOT, path), "utf8")); } catch { return {}; } };
const base = Object.assign({}, ...["benchmarks/lexical/mw-raw.json", "benchmarks/lexical/mw-units.json", "benchmarks/semantic-target/mw-captures.json", "benchmarks/context-support/mw-captures.json", "benchmarks/semantic-safety/mw-captures.json"].map(readJson));
globalThis.fetch = async (url) => {
  const key = decodeURIComponent(String(url).split("/json/")[1].split("?")[0]).toLowerCase();
  return new Response(JSON.stringify(key in base ? base[key] : []), { status: 200 });
};

const href = (path) => pathToFileURL(resolve(ROOT, path)).href;
const mw = await import(href("src/lib/dictionary/mw.ts"));
const cs = await import(href("src/lib/reading/context-sense.ts"));
const ses = await import(href("src/lib/reading/session.ts"));
const gs = await import(href("src/lib/guest-storage.ts"));

let pass = 0, fail = 0;
const check = (name, ok, detail = "") => { if (ok) pass++; else { fail++; console.log(`FAIL  ${name} ${detail}`); } };

// ---- a real exact sense with alternatives, as the Reading builds it -----------------------------------------------
const sentence = "What counts is where different groups live, whether they own cars, and whether they have a good bus or train service to switch to.";
const found = await mw.lookupDictionaryForm("counts");
const words = cs.sentenceWords(sentence).map((w) => w.toLowerCase());
const outcome = cs.resolveContextSenseOutcome({ surface: "counts", sentence, wordIndex: words.indexOf("counts"), entries: found.entries });
const sense = outcome.candidates.find((s) => s.id === "mw:count:verb:7");
const others = outcome.candidates.filter((s) => s.id !== sense.id);
const target = { sentence, span: [1, 1] };
const meaningFor = (origin) => ses.sessionMeaningFor(target, sense, others, undefined, origin);
const ORIGINS = ["context-resolved", "authored", "learner-selected"];

// ---- 1. what is saved: exact identity and the encounter are preserved, provenance is added ----------------------------
for (const origin of ORIGINS) {
  const saved = ses.savedItemFor(meaningFor(origin), "2026-01-01T00:00:00.000Z");
  check(`${origin}: exact sense id, canonical word, POS and definition preserved`, saved.id === "mw:count:verb:7" && saved.word === sense.lemma && saved.partOfSpeech === sense.partOfSpeech && saved.definition === sense.definition);
  check(`${origin}: the encountered form and sentence are preserved`, saved.sourceWord === "counts" && saved.example === sentence);
  check(`${origin}: the origin is recorded`, saved.senseOrigin === origin);
}
const noOrigin = ses.savedItemFor(meaningFor(undefined), "2026-01-01T00:00:00.000Z");
check("curated content (no origin): nothing is invented", !("senseOrigin" in noOrigin));
{
  const strip = (item) => { const { senseOrigin, ...rest } = item; return JSON.stringify(rest); };
  const all = ORIGINS.map((o) => strip(ses.savedItemFor(meaningFor(o), "2026-01-01T00:00:00.000Z")));
  check("everything except the origin is identical across origins (learning access is unchanged)", new Set([...all, strip(noOrigin)]).size === 1);
}

// ---- 2. persistence and reload (the real storage module) ----------------------------------------------------------------
// A pre-provenance item, exactly as older versions stored it: no senseOrigin.
const legacy = { id: "mw:expert:noun:1", word: "expert", partOfSpeech: "noun", definition: "A person who has special skill", example: "Many experts argue it.", dateAdded: "2025-06-01T00:00:00.000Z", sourceWord: "experts", hasPracticed: true };
store.set(gs.SAVED_WORDS_STORAGE_KEY, JSON.stringify([legacy]));

const idsByOrigin = { "context-resolved": "mw:count:verb:7", authored: "mw:attractive:adjective:2", "learner-selected": "mw:charge:noun:4" };
for (const origin of ORIGINS) {
  gs.saveWord({ ...ses.savedItemFor(meaningFor(origin), "2026-01-01T00:00:00.000Z"), id: idsByOrigin[origin] });
}
const reloaded = JSON.parse(localStorage.getItem(gs.SAVED_WORDS_STORAGE_KEY)); // "reload" = what the next page load reads
const byId = Object.fromEntries(reloaded.map((i) => [i.id, i]));
for (const origin of ORIGINS) check(`reload: ${origin} survives persistence`, byId[idsByOrigin[origin]]?.senseOrigin === origin);
check("reload: the learner-selected item keeps its exact id and encounter", byId["mw:charge:noun:4"].sourceWord === "counts" && byId["mw:charge:noun:4"].example === sentence);
check("backward compatibility: an existing item without provenance is left exactly as it was (not rewritten, no origin fabricated)", JSON.stringify(byId["mw:expert:noun:1"]) === JSON.stringify(legacy) && !("senseOrigin" in byId["mw:expert:noun:1"]));

// Learning patches and the late Vietnamese definition must not drop or invent provenance.
gs.updateSavedWordLearning("mw:charge:noun:4", { hasPracticed: true });
gs.addSavedWordDefinitionVi("mw:charge:noun:4", byId["mw:charge:noun:4"].definition, "tiền phải trả");
gs.updateSavedWordLearning("mw:expert:noun:1", { needsAnotherLook: true });
const patched = Object.fromEntries(JSON.parse(localStorage.getItem(gs.SAVED_WORDS_STORAGE_KEY)).map((i) => [i.id, i]));
check("learning/VI patches keep the origin of a learner-selected item", patched["mw:charge:noun:4"].senseOrigin === "learner-selected" && patched["mw:charge:noun:4"].hasPracticed === true && patched["mw:charge:noun:4"].definitionVi === "tiền phải trả");
check("learning patches do not give a legacy item an origin", !("senseOrigin" in patched["mw:expert:noun:1"]) && patched["mw:expert:noun:1"].needsAnotherLook === true);
// The same exact sense saved again keeps the record of how it was FIRST saved (saving is idempotent).
gs.saveWord({ ...ses.savedItemFor(meaningFor("context-resolved"), "2026-02-01T00:00:00.000Z"), id: "mw:charge:noun:4" });
const again = JSON.parse(localStorage.getItem(gs.SAVED_WORDS_STORAGE_KEY)).filter((i) => i.id === "mw:charge:noun:4");
check("saving the same exact sense again never upgrades a learner-selected item to context-resolved", again.length === 1 && again[0].senseOrigin === "learner-selected");

// ---- 3. reading provenance: unknown is unknown ----------------------------------------------------------------------------
check("an item with no origin is UNKNOWN, never context-resolved", ses.senseOriginOf(legacy) === "unknown" && ses.senseOriginOf({}) === "unknown");
check("senseOriginOf reads a session meaning and a saved item the same way", ses.senseOriginOf(meaningFor("authored")) === "authored" && ses.senseOriginOf(byId["mw:count:verb:7"]) === "context-resolved");
check("only the learner's own pick is treated as learner-selected (unknown is not)", ses.isLearnerSelected(meaningFor("learner-selected")) && ses.isLearnerSelected(byId["mw:charge:noun:4"]) && !ses.isLearnerSelected(legacy) && !ses.isLearnerSelected(meaningFor("authored")) && !ses.isLearnerSelected(meaningFor("context-resolved")) && !ses.isLearnerSelected(meaningFor(undefined)));

// ---- 4. downstream surfaces ------------------------------------------------------------------------------------------------------
const lf = (path) => readFileSync(resolve(ROOT, path), "utf8").split("\r\n").join("\n");
const stages = lf("src/components/prototype/learning-stages.tsx");
const choose = lf("src/components/practice/choose-meaning-exercise.tsx");
const explain = lf("src/components/practice/explain-meaning-exercise.tsx");
const practice = lf("src/lib/reading/practice.ts");
const practiceSession = lf("src/data/practice-session.ts");
const myWords = lf("src/app/my-words/page.tsx");

check("Understand: a learner-selected meaning is labelled as the learner's, not stated as the sentence's meaning", /isLearnerSelected\(meaning\) && <p[^>]*>You chose this meaning for the sentence\.<\/p>/.test(stages));
check("Day 0 / Day 2 meaning question: \"here\" is not asserted for a learner-selected sense", /isLearnerSelected\(meaning\) \? "Which meaning did you save\?" : "What does it mean here\?"/.test(stages));
check("main Practice (choose): the in-this-sentence claim is the learner's own for a learner-selected sense", choose.includes("isLearnerSelected(item) ? `Which meaning did you save for") && choose.includes("have in this sentence?`"));
check("main Practice (explain): the in-this-sentence claim is the learner's own for a learner-selected sense", explain.includes("isLearnerSelected(item) ? `What did you take") && explain.includes("mean in this sentence? Explain it in your own words.`"));
check("scheduling and answer keys do not depend on provenance (Day 0, Day 2, main Practice sessions)", !/origin|senseOrigin|isLearnerSelected/i.test(practice) && !/origin|senseOrigin|isLearnerSelected/i.test(practiceSession));
check("a learner-selected sense is still practised: no task excludes or reorders by provenance", !/learner-selected/.test(practice) && !/learner-selected/.test(practiceSession));
check("My Words: no provenance label or filter (it shows the saved exact meaning; no contextual claim is made there)", !/senseOrigin|isLearnerSelected|learner-selected/.test(myWords));

console.log(`\nprovenance: ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
