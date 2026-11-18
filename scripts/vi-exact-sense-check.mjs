// Targeted checks: Vietnamese support belongs to the exact sense the learner resolved.
//
//   npm run test:vi
//
// Offline. The real pipeline (lookup -> exact senses -> enrichment attaches support to each sense -> resolve ->
// Save -> Practice) runs with a STAND-IN translator whose output is a function of the English definition it is
// given. That proves WHICH sense each Vietnamese string is attached to, that every route reaches the boundary,
// and what happens on failure. It cannot judge translation QUALITY: that is the model's. No network, no AI.
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadPracticeSession, loadTranspiled } from "./practice-loader.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
delete process.env.ANTHROPIC_API_KEY;
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";

const readJson = (path) => JSON.parse(readFileSync(resolve(ROOT, path), "utf8"));
const raw = { ...readJson("benchmarks/lexical/mw-raw.json"), ...readJson("benchmarks/lexical/mw-units.json"), ...readJson("benchmarks/semantic-target/mw-captures.json") };
globalThis.fetch = async (url) => {
  const u = String(url);
  if (!u.includes("dictionaryapi.com/api/v3/references/learners/json/")) return new Response("[]", { status: 200 });
  const key = decodeURIComponent(u.split("/json/")[1].split("?")[0]).toLowerCase();
  if (!(key in raw)) throw new Error(`No captured Merriam-Webster response for "${key}"`);
  return new Response(JSON.stringify(raw[key]), { status: 200 });
};

const href = (path) => pathToFileURL(resolve(ROOT, path)).href;
const mw = await import(href("src/lib/dictionary/mw.ts"));
const cs = await import(href("src/lib/reading/context-sense.ts"));
const fb = await import(href("src/lib/dictionary/fallback-wiktionary.ts"));
const enrichment = await import(href("src/lib/dictionary/enrichment.ts"));
const ses = await import(href("src/lib/reading/session.ts"));
const { discoverLexicalUnits } = await import(href("src/lib/dictionary/lexical-units.ts"));
const { promotableUnit } = await import(href("src/lib/reading/unit-promotion.ts"));
const { WIKTIONARY_SUBSET } = await import(href("src/data/lexical-sources/wiktionary-subset.ts"));
const ps = await loadPracticeSession(ROOT);

// --- stand-in translator: output = f(the English definition it is given); records what it was asked ---
const definitionKey = (definition) => String(definition).toLowerCase().split(/\s+(?:see also|compare)\b/i)[0].replace(/\s+/g, " ").replace(/[.:;,\s]+$/, "").trim();
const stubVi = (definition) => `VI«${definitionKey(definition)}»`;
const asked = [];
const install = () => enrichment.setEnrichmentTranslatorForTests(async (entry) => { asked.push({ word: entry.word, definitions: entry.meanings.map((m) => m.definition) }); return entry.meanings.map((m) => ({ definitionVi: stubVi(m.definition), synonyms: [] })); });
const off = () => enrichment.setEnrichmentTranslatorForTests(null);
install();

let passes = 0, failures = 0;
const check = (name, ok, detail = "") => { if (ok) passes++; else failures++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + detail}`); };
const senses = (entries) => cs.flattenSenses(entries);
const classify = (sense) => (!sense.definitionVi ? "VI_MISSING" : sense.definitionVi === stubVi(sense.definition) ? "VI_PASS" : "VI_MISMATCH");
const mwEntries = async (query) => { const r = await mw.lookupDictionaryForm(query); return "entries" in r ? r.entries : []; };

const grab = (text, from, to) => [...text.slice(from, to).matchAll(/^\s+"([^"]{60,})",?\s*$/gm)].map((m) => m[1]);
const rp = readFileSync(resolve(ROOT, "src/data/reading-passages.ts"), "utf8");
const urbanSrc = readFileSync(resolve(ROOT, "src/data/urban-transport.tsx"), "utf8");
const heatAt = rp.indexOf('slug: "urban-heat"'), aiAt = rp.indexOf('slug: "ai-and-learning"');
const sentences = [...grab(urbanSrc, urbanSrc.indexOf("export const paragraphs"), urbanSrc.length).slice(0, 4), ...grab(rp, heatAt, aiAt), ...grab(rp, aiAt, rp.length)].flatMap((p) => cs.splitSentences(p).map((s) => s.trim()));
const sentenceWith = (needle) => sentences.find((s) => s.toLowerCase().includes(needle.toLowerCase()));

// ---- 1. MW defined run-ons now reach the exact-sense boundary ------------------------------------------------------------------------
asked.length = 0;
const takePlace = senses(await mwEntries("take place"));
check("1 `take place` (MW run-on): VI belongs to the exact sense `mw:take-place:phrase:1` = \"To happen\"", takePlace.length === 1 && takePlace[0].id === "mw:take-place:phrase:1" && takePlace[0].definition === "To happen" && takePlace[0].definitionVi === "VI«to happen»", JSON.stringify(takePlace.map((s) => [s.id, s.definitionVi])));
check("1 only the run-on's own definition was translated: nothing about generic `take` or `place`", asked.length === 1 && asked[0].word === "take place" && asked[0].definitions.join() === "to happen", JSON.stringify(asked));
const pointOut = senses(await mwEntries("point out"));
check("1 `point out` (phrasal verb): each exact phrasal sense has its OWN Vietnamese, the ids are the ones it has on `point`", pointOut.map((s) => s.id).join() === "mw:point:verb:8,mw:point:verb:9" && pointOut.every((s) => classify(s) === "VI_PASS") && new Set(pointOut.map((s) => s.definitionVi)).size === 2, JSON.stringify(pointOut.map((s) => [s.id, s.definitionVi])));
const ratherThan = senses(await mwEntries("rather than"));
check("1 `rather than`: both exact phrase senses are supported, each by its own definition", ratherThan.map((s) => s.id).join() === "mw:rather-than:phrase:1,mw:rather-than:phrase:2" && ratherThan.every((s) => classify(s) === "VI_PASS") && new Set(ratherThan.map((s) => s.definitionVi)).size === 2);
check("1 a run-on's `definition`, ids and source are exactly what they were (support is added, nothing rewritten)", takePlace[0].definition === "To happen" && !("source" in takePlace[0]) && takePlace[0].lemma === "take place");

// ---- 2. the Wiktionary fallback reaches the same boundary --------------------------------------------------------------------------------
asked.length = 0;
const gs = senses(await fb.lookupFallbackEntries("greenspace"));
const gsSource = WIKTIONARY_SUBSET.entries.find((e) => e.word === "greenspace").senses[0].glosses.join(" — ");
check("2 `greenspace`: VI belongs to the exact Wiktionary sense `wikt:greenspace:noun:…`", gs.length === 1 && /^wikt:greenspace:noun:[0-9a-f]{8}$/.test(gs[0].id) && classify(gs[0]) === "VI_PASS", JSON.stringify(gs.map((s) => [s.id, s.definitionVi])));
check("2 the English source definition is verbatim Wiktionary text and the attribution is still attached to it (not to the Vietnamese)", gs[0].definition === gsSource && gs[0].source?.provider === "wiktionary" && gs[0].source.license === "CC BY-SA 4.0" && Object.keys(gs[0].source).sort().join() === "entry,license,licenseUrl,provider,url", JSON.stringify(gs[0].source));
check("2 the short gloss (Wordly support) is untouched by Vietnamese support", gs[0].shortGloss === "open land in a city, such as a park, that is not built on");
const roof = senses(await fb.lookupFallbackEntries("green roof"));
check("2 `green roof` has three senses and each has its OWN Vietnamese: one headword never shares one translation", roof.length === 3 && new Set(roof.map((s) => s.definitionVi)).size === 3 && roof.every((s) => classify(s) === "VI_PASS") && new Set(roof.map((s) => s.id)).size === 3, JSON.stringify(roof.map((s) => s.definitionVi)));
check("2 the senses of one headword were translated as separate indexed senses of one entry request (never merged)", asked.filter((a) => a.word === "green roof").length === 1 && asked.find((a) => a.word === "green roof").definitions.length === 3);

// ---- 3. standalone constituent vs explicitly chosen compound: distinct targets, distinct support --------------------------------------------------
const space = senses(await mwEntries("space")).filter((s) => s.formMatch !== false);
check("3 standalone `space` keeps its own exact-sense Vietnamese (MW ordinary senses)", space.length > 0 && space.every((s) => classify(s) === "VI_PASS" && s.id.startsWith("mw:space:")), JSON.stringify(space.slice(0, 2).map((s) => [s.id, s.definitionVi])));
check("3 the compound `greenspace` Vietnamese is not any `space` sense's: two different targets, two different supports", !space.some((s) => s.definitionVi === gs[0].definitionVi) && gs[0].source && !space.some((s) => s.source));
const roofStandalone = senses(await mwEntries("roofs")).filter((s) => s.formMatch !== false);
check("3 standalone `roof` (from `roofs`) is its own MW sense with its own Vietnamese, separate from every `green roof` sense", roofStandalone.length > 0 && roofStandalone.every((s) => classify(s) === "VI_PASS" && s.id.startsWith("mw:roof:")) && !roofStandalone.some((s) => roof.some((g) => g.definitionVi === s.definitionVi)));

// ---- 4. ordinary MW control: unchanged ----------------------------------------------------------------------------------------------------------------
const limited = senses(await mwEntries("limited"));
check("4 an ordinary MW sense (`limited`) has the Vietnamese of its own definition, exactly as before", limited.length > 0 && limited.every((s) => classify(s) === "VI_PASS"), JSON.stringify(limited.slice(0, 2).map((s) => [s.id, s.definitionVi])));
const enrichmentSource = readFileSync(resolve(ROOT, "src/lib/dictionary/enrichment.ts"), "utf8").replace(/\r\n/g, "\n");
check("4 the Merriam-Webster prompt and cache key are untouched (a non-MW source only gets its own prompt variant)", /source === "wiktionary" \? WIKTIONARY_SYSTEM_PROMPT : SYSTEM_PROMPT/.test(enrichmentSource) && /Merriam-Webster, which is the authoritative source/.test(enrichmentSource) && /WIKTIONARY_SYSTEM_PROMPT = SYSTEM_PROMPT\.replace\(\/Merriam-Webster\/g, "Wiktionary"\)/.test(enrichmentSource));
check("4 no new translation provider: the only model call is the existing one", (enrichmentSource.match(/requestClaudeText\(/g) ?? []).length === 1 && !/openai|google|deepl|fetch\(/i.test(enrichmentSource));

// ---- 5. failure behavior: no Vietnamese, never a substitute ----------------------------------------------------------------------------------------------
enrichment.setEnrichmentTranslatorForTests(async (entry) => { if (entry.word === "take place") throw new Error("model unavailable"); return entry.meanings.map((m) => ({ definitionVi: stubVi(m.definition), synonyms: [] })); });
const failed = senses(await mwEntries("take place"));
const other = senses(await mwEntries("limited"));
check("5 when the translation fails, the exact sense simply has NO Vietnamese (no headword, root or neighbouring-sense fallback)", failed.length === 1 && failed[0].definitionVi === undefined && failed[0].definition === "To happen" && failed[0].id === "mw:take-place:phrase:1");
check("5 a failure for one entry does not touch another's support", other.every((s) => classify(s) === "VI_PASS"));
enrichment.setEnrichmentTranslatorForTests(async (entry) => entry.meanings.slice(1).map((m) => ({ definitionVi: stubVi(m.definition), synonyms: [] })));
const wrongCount = senses(await fb.lookupFallbackEntries("green roof"));
check("5 an answer with the wrong number of senses is rejected whole: no sense gets another sense's Vietnamese", wrongCount.length === 3 && wrongCount.every((s) => s.definitionVi === undefined));
const unenriched = senses(fb.WIKTIONARY_FALLBACK.entries("greenspace"));
check("5 [classification control] a route that bypasses enrichment is reported as VI_MISSING", classify(unenriched[0]) === "VI_MISSING");
check("5 [classification control] Vietnamese from another sense is reported as VI_MISMATCH", classify({ ...gs[0], definitionVi: roof[0].definitionVi }) === "VI_MISMATCH");
install();

// ---- 6. translation has no authority over the target ---------------------------------------------------------------------------------------------------------
async function outcomes() {
  const out = [];
  for (const [needle, word, query] of [["has taken place", "taken", "take place"], ["point out that", "point", "point out"], ["rather than a replacement", "than", "rather than"], ["limited green space", "space", "space"], ["Green roofs may", "roofs", "roofs"], ["a greater challenge", "greater", "greater"]]) {
    const sentence = sentenceWith(needle);
    const index = cs.sentenceWords(sentence).map((w) => w.toLowerCase()).indexOf(word);
    const units = await discoverLexicalUnits(sentence, index);
    const promoted = promotableUnit(units, index);
    const outcome = cs.resolveContextSenseOutcome({ surface: query, sentence, wordIndex: index, entries: await mwEntries(query) });
    out.push([needle, word, promoted?.canonical ?? null, units.map((u) => `${u.canonical}:${u.role}:${u.basis}`).join("|"), outcome?.status, outcome ? (outcome.status === "resolved" ? [outcome.primary, ...outcome.alternatives] : outcome.candidates).map((s) => s.id).join(",") : null]);
  }
  return JSON.stringify(out);
}
const withVi = await outcomes();
off();
const withoutVi = await outcomes();
install();
check("6 promotion, unit roles and resolver outcomes are identical with and without Vietnamese support (translation cannot change target scope)", withVi === withoutVi, `${withVi.slice(0, 160)} vs ${withoutVi.slice(0, 160)}`);
check("6 the unit discovery path never calls the translator (it does not even see Vietnamese)", await (async () => { asked.length = 0; await discoverLexicalUnits(sentenceWith("limited green space"), 1); return asked.length === 0; })());

// ---- 7. persistence: the exact-sense Vietnamese follows the saved target ---------------------------------------------------------------------------------------
async function savedFrom(needle, from, to, query, source, pick) {
  const sentence = sentenceWith(needle);
  const words = cs.sentenceWords(sentence).map((w) => w.toLowerCase());
  const start = words.findIndex((_, i) => needle.toLowerCase().split(" ").every((w, k) => words[i + k] === w));
  const at = (w) => start + needle.toLowerCase().split(" ").indexOf(w);
  const entries = source === "wiktionary" ? await fb.lookupFallbackEntries(query) : await mwEntries(query);
  const sense = senses(entries).find(pick);
  const meaning = ses.sessionMeaningFor({ sentence, span: [at(from), at(to ?? from)] }, sense, []);
  return { sense, saved: ses.savedItemFor(meaning, "2026-01-01T00:00:00.000Z") };
}
const run = await savedFrom("has taken place", "taken", "place", "take place", "mw", () => true);
check("7 [Reading -> Save, run-on] `take place`: the saved item keeps the exact-sense Vietnamese, id, canonical word and encountered form", run.saved.id === "mw:take-place:phrase:1" && run.saved.word === "take place" && run.saved.sourceWord === "taken place" && run.saved.definitionVi === "VI«to happen»" && !run.saved.source, JSON.stringify(run.saved));
const fall = await savedFrom("limited green space", "green", "space", "greenspace", "wiktionary", () => true);
check("7 [Reading -> Save, fallback] `green space`: the saved item keeps the Wiktionary sense id, provenance, verbatim definition and its Vietnamese", /^wikt:greenspace:noun:/.test(fall.saved.id) && fall.saved.word === "greenspace" && fall.saved.sourceWord === "green space" && fall.saved.definition === gsSource && fall.saved.definitionVi === stubVi(gsSource) && fall.saved.source?.provider === "wiktionary", JSON.stringify(fall.saved));
const space1 = await savedFrom("limited green space", "space", undefined, "space", "mw", (s) => s.id === "mw:space:noun:1");
check("7 [Save] standalone `space` and the compound are two different saved targets with different Vietnamese", space1.saved.id === "mw:space:noun:1" && space1.saved.definitionVi && space1.saved.definitionVi !== fall.saved.definitionVi && space1.saved.sourceWord === "space");
for (const [label, item] of [["take place", run.saved], ["greenspace", fall.saved]]) {
  const session = ps.createPracticeSession([item]);
  const prompt = ps.getNextPracticePrompt(session);
  check(`7 [Practice] the real Practice session carries the \`${label}\` item with the same exact-sense Vietnamese and identity`, prompt?.prompt.meaning.definitionVi === item.definitionVi && prompt.prompt.meaning.id === item.id && prompt.prompt.meaning.word === item.word);
}

// ---- 8. late enrichment keeps its race-safety: it can only patch the same exact meaning --------------------------------------------------------------------
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
globalThis.window = { dispatchEvent() {}, addEventListener() {}, removeEventListener() {} };
const storage = await loadTranspiled(ROOT, "src/lib/guest-storage.ts");
const readSaved = () => JSON.parse(store.get(storage.SAVED_WORDS_STORAGE_KEY) ?? "[]");
const bare = { ...run.saved }; delete bare.definitionVi;
storage.saveWord(bare);
storage.addSavedWordDefinitionVi(bare.id, "A different English sense", "VI wrong sense");
check("8 a late Vietnamese for a DIFFERENT English definition is not applied", readSaved()[0].definitionVi === undefined);
storage.addSavedWordDefinitionVi("mw:take:verb:1", bare.definition, "VI wrong id");
check("8 a late Vietnamese for a different sense id is not applied (and no item is created)", readSaved()[0].definitionVi === undefined && readSaved().length === 1);
storage.addSavedWordDefinitionVi(bare.id, bare.definition, "VI«to happen»");
check("8 the same exact sense (same id AND same English definition) is patched", readSaved()[0].definitionVi === "VI«to happen»");
storage.addSavedWordDefinitionVi(bare.id, bare.definition, "VI replaced");
check("8 an existing Vietnamese is never overwritten by a late one", readSaved()[0].definitionVi === "VI«to happen»");
storage.removeWord(bare.id);
storage.addSavedWordDefinitionVi(bare.id, bare.definition, "VI«to happen»");
check("8 late enrichment never recreates a removed saved item", readSaved().length === 0);

// ---- 9. English stays primary; Vietnamese is secondary support; attribution stays with the English source -------------------------------------------------------
const lines = readFileSync(resolve(ROOT, "src/components/prototype/prototype-ui.tsx"), "utf8").replace(/\r\n/g, "\n");
const meaningLines = lines.slice(lines.indexOf("export function MeaningLines"), lines.indexOf("export function MeaningLines") + 900);
check("9 EN is the first, larger line; VI follows in the established smaller `text-vi` style", meaningLines.indexOf("<p className={lead}>") !== -1 && meaningLines.indexOf("<p className={lead}>") < meaningLines.indexOf('lang="vi"') && /text-support text-vi/.test(meaningLines));
const panel = readFileSync(resolve(ROOT, "src/components/prototype/reading-panel.tsx"), "utf8").replace(/\r\n/g, "\n");
check("9 the Wiktionary attribution is attached to the English definition block, not to the Vietnamese", /<MeaningLines definition=\{sense\.definition\}[^\n]*\/><\/div>\n\s*<ReadingSource source=\{sense\.source\}/.test(panel));
const sourceNote = readFileSync(resolve(ROOT, "src/components/source-note.tsx"), "utf8");
check("9 the attribution text names Wiktionary and the license only (it does not claim the Vietnamese)", /Wiktionary/.test(sourceNote) && !/vietnam|\bVI\b/i.test(sourceNote.replace(/lang="vi"/g, "")));

off();
console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures > 0 ? 1 : 0);
