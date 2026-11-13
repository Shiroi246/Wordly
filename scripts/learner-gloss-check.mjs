// Shared learner-gloss policy: Reading and Practice resolve the SAME English wording for the same exact sense.
//
//   npm run test:learner-gloss
//
// Offline pure checks: the real session/practice code, no network.
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
import { loadPracticeSession } from "./practice-loader.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
const href = (p) => pathToFileURL(resolve(ROOT, p)).href;
const ses = await import(href("src/lib/reading/session.ts"));
// practice.ts imports a .tsx data module (only `urbanWords`, distractor fallback) the script loader cannot resolve:
// transpile a cache copy with that one import stubbed (same approach as practice-day0-check).
const practiceSrc = readFileSync(resolve(ROOT, "src/lib/reading/practice.ts"), "utf8").replace('import { urbanWords } from "@/data/urban-transport";', "const urbanWords = [];").replace('from "./session"', 'from "@/lib/reading/session"');
const cacheDir = resolve(ROOT, "node_modules/.cache/wordly-scripts");
mkdirSync(cacheDir, { recursive: true });
const cached = resolve(cacheDir, "learner-gloss-check-practice.mjs");
writeFileSync(cached, ts.transpileModule(practiceSrc, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
const prac = await import(pathToFileURL(cached).href);
const ps = await loadPracticeSession(ROOT);
const { PRACTICE_GLOSSES } = await import(href("src/data/practice-glosses.ts"));
const { WIKTIONARY_SHORT_GLOSSES } = await import(href("src/data/lexical-sources/wiktionary-short-glosses.ts"));

let failures = 0;
const check = (name, ok, detail = "") => { if (!ok) failures++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + detail}`); };
const lc = (s) => s.toLowerCase();
const WIKT = { provider: "wiktionary", entry: "x", url: "https://en.wiktionary.org/wiki/x", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/" };
const SENTENCE = "Green roofs may also help cities.";

// Every wording surface for one exact sense: Reading, Day 0 Practice (task gloss), main /practice (choice), saved item.
function surfaces(sense) {
  const meaning = ses.sessionMeaningFor({ sentence: SENTENCE, span: [0, 0] }, { lemma: "x", partOfSpeech: "noun", ...sense }, []);
  const saved = ses.savedItemFor(meaning, "2026-01-01T00:00:00.000Z");
  const choice = ps.getMeaningChoices(saved, [], 0).find((c) => c.isCorrect);
  return {
    reading: ses.readingGloss(sense).text,
    practice: prac.buildTask("word-to-meaning", meaning, [meaning]).gloss,
    main: ses.learnerGloss(choice.id, choice.definition, { source: choice.senseSource }),
    meaning, saved, choice,
  };
}

// 1. curated MW
const mwId = "mw:pollution:noun:1";
const mw = surfaces({ id: mwId, definition: "Harmful substances that make air, water, or soil dirty" });
check("1 curated MW: Reading, Practice task and main Practice show the same curated gloss", lc(mw.reading) === lc(PRACTICE_GLOSSES[mwId].gloss) && mw.practice === PRACTICE_GLOSSES[mwId].gloss && mw.main === PRACTICE_GLOSSES[mwId].gloss, JSON.stringify([mw.reading, mw.practice, mw.main]));

// 2. curated Wiktionary
const wId = "wikt:green-roof:noun:06abaea0";
const wk = surfaces({ id: wId, definition: "A roof of a house that is covered with vegetation.", source: WIKT });
check("2 curated Wiktionary: all three equal the existing WIKTIONARY_SHORT_GLOSSES value", lc(wk.reading) === WIKTIONARY_SHORT_GLOSSES[wId] && wk.practice === WIKTIONARY_SHORT_GLOSSES[wId] && wk.main === WIKTIONARY_SHORT_GLOSSES[wId], JSON.stringify([wk.reading, wk.practice, wk.main]));

// 3. uncurated external Wiktionary: verbatim on both (a long definition with a colon, "such as" and a capital would all be altered by MW shortening)
const longDef = "A device (such as a switch): used to turn something on or off, found in most homes and offices across the world.";
const ex = surfaces({ id: "wikt:test:noun:00000000", definition: longDef, source: WIKT });
check("3 uncurated Wiktionary: Reading, Practice task and main Practice are all the VERBATIM source definition", ex.reading === longDef && ex.practice === longDef && ex.main === longDef, JSON.stringify([ex.reading, ex.practice, ex.main]));
const shortExt = surfaces({ id: "wikt:test:noun:00000001", definition: "To happen", source: WIKT });
check("3 a short external definition keeps its capital and is not lowercased by Practice", shortExt.reading === "To happen" && shortExt.practice === "To happen" && shortExt.main === "To happen", JSON.stringify([shortExt.reading, shortExt.practice, shortExt.main]));
check("3 an uncurated external distractor is verbatim in Practice too (otherSenses keep their source)", (() => {
  const target = ses.sessionMeaningFor({ sentence: SENTENCE, span: [0, 0] }, { id: "mw:a:noun:1", lemma: "a", partOfSpeech: "noun", definition: "Alpha" }, [{ id: "wikt:test:noun:00000002", lemma: "a", partOfSpeech: "noun", definition: longDef, source: WIKT }]);
  return target.otherSenses[0].source?.provider === "wiktionary" && ses.learnerGloss(target.otherSenses[0].id, target.otherSenses[0].definition, target.otherSenses[0]) === longDef;
})());

// 4. uncurated MW: the two existing behaviours are unchanged (reference copies of the pre-change code)
const legacyReading = (d) => { const h = d.split(": ")[0].trim(); return h.length >= 12 ? h : d; };
const legacyPractice = (d) => { const t = legacyReading(d).replace(/\s*\(such as[^)]*\)/gi, "").replace(/\((something or someone|someone or something|something|someone)\)/gi, "$1").replace(/\s+/g, " ").trim(); if (t.length === 0 || t.length > 70) return legacyReading(d); return /^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; };
for (const d of [longDef, "To happen", "A thing (such as a rope): used for tying", "Done by (someone) to (something) in a way that is very careful", "Very large: bigger than usual"]) {
  const s = surfaces({ id: "mw:zzunseen:noun:1", definition: d });
  check(`4 uncurated MW «${d.slice(0, 32)}…»: Reading and Practice keep their existing wording`, s.reading === legacyReading(d) && s.practice === legacyPractice(d) && s.main === legacyPractice(d), JSON.stringify([s.reading, s.practice, s.main]));
}

// 5. explicit shortGloss wins on every path
const sg = surfaces({ id: mwId, definition: "x", shortGloss: "explicit wording" });
check("5 explicit shortGloss beats the curated MW gloss on Reading and Practice", lc(sg.reading) === "explicit wording" && sg.practice === "explicit wording" && sg.meaning.shortGloss === "explicit wording", JSON.stringify([sg.reading, sg.practice]));
const sgw = surfaces({ id: wId, definition: "x", shortGloss: "explicit wording", source: WIKT });
check("5 explicit shortGloss beats the curated Wiktionary gloss and an external definition", lc(sgw.reading) === "explicit wording" && sgw.practice === "explicit wording", JSON.stringify([sgw.reading, sgw.practice]));
check("5 the resolver itself orders explicit > PRACTICE_GLOSSES > WIKTIONARY_SHORT_GLOSSES > fallback", ses.resolveLearnerGloss({ id: mwId, definition: "d", shortGloss: "e" }).text === "e" && ses.resolveLearnerGloss({ id: mwId, definition: "d" }).text === PRACTICE_GLOSSES[mwId].gloss && ses.resolveLearnerGloss({ id: wId, definition: "d" }).text === WIKTIONARY_SHORT_GLOSSES[wId] && ses.resolveLearnerGloss({ id: "wikt:q:noun:0", definition: "d: e", source: WIKT }).text === "d: e");

// 6. legacy saved item with no source metadata
const legacy = { id: "mw:legacy:noun:1", word: "legacy", partOfSpeech: "noun", definition: longDef, dateAdded: "2026-01-01T00:00:00.000Z" };
const legacyChoice = ps.getMeaningChoices(legacy, [], 0).find((c) => c.isCorrect);
check("6 legacy saved item (no source): still works, MW shortening applies, no source is fabricated", !("senseSource" in legacyChoice) && !("source" in legacy) && ses.learnerGloss(legacyChoice.id, legacyChoice.definition, { source: legacyChoice.senseSource }) === legacyPractice(longDef));

// 7. provenance/source metadata is untouched by gloss resolution
check("7 saved item and choice keep the same source object, definition and id after gloss resolution", ex.saved.source === ex.meaning.source && ex.saved.source?.provider === "wiktionary" && ex.saved.definition === longDef && ex.saved.id === "wikt:test:noun:00000000" && ex.choice.senseSource === ex.saved.source && ex.choice.definition === longDef && !("shortGloss" in ex.saved) && !("source" in mw.saved));

// 8. Exact-sense enrichment POC: three circular live Wiktionary senses (content approved by the owner; this checks wiring only).
const { wiktionarySenseIds } = await import(href("src/lib/dictionary/fallback-wiktionary.ts"));
const POC = [
  { word: "availability", pos: "noun", def: "The quality of being available.", id: "wikt:availability:noun:a61ddbe8", gloss: "the state of being free, ready, or possible to get or use", surface: "availability" },
  { word: "efficiently", pos: "adv", def: "In an efficient manner.", id: "wikt:efficiently:adv:7c9d7cef", gloss: "in a way that gets good results without wasting time or effort", surface: "Efficiently" },
  { word: "independently", pos: "adv", def: "In an independent manner.", id: "wikt:independently:adv:0506322a", gloss: "without depending on or being controlled by someone or something else", surface: "independently" },
];
const idFor = (word, pos, def) => [...wiktionarySenseIds({ word, pos, url: "", kaikki: "", forms: [], senses: [{ glosses: [def] }] }).values()][0];
for (const p of POC) {
  const WSRC = { ...WIKT, entry: p.word, url: `https://en.wiktionary.org/wiki/${p.word}` };
  check(`8 ${p.word}: production id derivation still yields the approved id`, idFor(p.word, p.pos, p.def) === p.id, idFor(p.word, p.pos, p.def));
  check(`8 ${p.word}: gloss is the approved wording, keyed by the exact id`, WIKTIONARY_SHORT_GLOSSES[p.id] === p.gloss);
  const sentence = `${p.surface} matters here.`;
  const meaning = ses.sessionMeaningFor({ sentence, span: [0, 0] }, { id: p.id, lemma: p.word, partOfSpeech: p.pos, definition: p.def, source: WSRC }, [], undefined, "learner-selected");
  const saved = ses.savedItemFor(meaning, "2026-01-01T00:00:00.000Z");
  const choice = ps.getMeaningChoices(saved, [], 0).find((c) => c.isCorrect);
  const reading = ses.readingGloss({ id: p.id, definition: p.def, source: WSRC }).text;
  const practice = prac.buildTask("word-to-meaning", meaning, [meaning]).gloss;
  const main = ses.learnerGloss(choice.id, choice.definition, { source: choice.senseSource });
  check(`8 ${p.word}: Reading, Day 0 Practice and main /practice resolve the SAME approved gloss`, lc(reading) === p.gloss && practice === p.gloss && main === p.gloss, JSON.stringify([reading, practice, main]));
  check(`8 ${p.word}: save keeps verbatim source definition, exact id, provenance and encountered form (no gloss stored)`, saved.definition === p.def && saved.id === p.id && saved.source?.provider === "wiktionary" && /CC BY-SA/.test(saved.source.license) && saved.sourceWord === p.surface && saved.word === p.word && !("shortGloss" in saved) && meaning.definition === p.def);
  check(`8 ${p.word}: gloss availability creates no contextual confidence (stays learner-selected; an unmarked save has no origin)`, saved.senseOrigin === "learner-selected" && ses.isLearnerSelected(saved) && !("senseOrigin" in ses.savedItemFor(ses.sessionMeaningFor({ sentence, span: [0, 0] }, { id: p.id, lemma: p.word, partOfSpeech: p.pos, definition: p.def, source: WSRC }, []), "2026-01-01T00:00:00.000Z")));
}
// negative controls
const dId = "wikt:densely:adv:cd8e1d47";
check("8 densely: derivation unchanged and NO curated gloss (negative control)", idFor("densely", "adv", "In a dense manner.") === dId && !(dId in WIKTIONARY_SHORT_GLOSSES));
const dense = surfaces({ id: dId, definition: "In a dense manner.", source: WIKT });
check("8 densely: Reading, Practice and main Practice fall back safely to the verbatim source definition", dense.reading === "In a dense manner." && dense.practice === "In a dense manner." && dense.main === "In a dense manner.", JSON.stringify([dense.reading, dense.practice, dense.main]));
check("8 exactly the approved POC ids were added beyond the original five", Object.keys(WIKTIONARY_SHORT_GLOSSES).length === 8 && ["environmental", "disproportionately", "generative", "commuters"].every((w) => !Object.keys(WIKTIONARY_SHORT_GLOSSES).some((k) => k.startsWith(`wikt:${w}:`))));
check("8 an unrelated curated MW sense is unchanged", lc(mw.reading) === lc(PRACTICE_GLOSSES[mwId].gloss) && mw.practice === PRACTICE_GLOSSES[mwId].gloss && mw.main === PRACTICE_GLOSSES[mwId].gloss);

console.log(failures ? `\n${failures} FAILED` : "\nall passed");
process.exit(failures ? 1 : 0);
