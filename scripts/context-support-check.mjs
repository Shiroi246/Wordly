// Focused checks for the Selective Context Support POC (cities-congestion: attractive, alternative; relief's mapping was removed in the final audit, 2026-11-12; alongside and relief
// is the negative control). Offline, on REAL captured Merriam-Webster responses (benchmarks/context-support).
//
//   npm run test:context-support
//
// The real-browser behaviour (no chooser, Add saves the exact id, evidence review) is in `npm run check:reading-questions`.
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
delete process.env.ANTHROPIC_API_KEY;
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";
const raw = JSON.parse(readFileSync(resolve(ROOT, "benchmarks/context-support/mw-captures.json"), "utf8"));
globalThis.fetch = async (url) => {
  const key = decodeURIComponent(String(url).split("/json/")[1].split("?")[0]).toLowerCase();
  if (!(key in raw)) throw new Error(`No captured Merriam-Webster response for "${key}"`);
  return new Response(JSON.stringify(raw[key]), { status: 200 });
};

const href = (path) => pathToFileURL(resolve(ROOT, path)).href;
const src = (path) => readFileSync(resolve(ROOT, path), "utf8");
const mw = await import(href("src/lib/dictionary/mw.ts"));
const cs = await import(href("src/lib/reading/context-sense.ts"));
const sup = await import(href("src/lib/reading/context-support.ts"));
const ses = await import(href("src/lib/reading/session.ts"));
const { citiesCongestion: unit } = await import(href("src/data/cities-congestion.ts"));
const { PRACTICE_GLOSSES } = await import(href("src/data/practice-glosses.ts"));

let passes = 0, failures = 0;
const check = (name, ok, detail = "") => { if (ok) passes++; else failures++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + detail}`); };

const sentences = unit.paragraphs.flatMap((paragraph) => cs.splitSentences(paragraph).map((s) => s.trim()));
const EXPECTED = { attractive: "mw:attractive:adjective:2", alternative: "mw:alternative:noun:1" };
const RELIEF = "Yet the evidence suggests that the relief rarely lasts.";
const ALONG = "They rose most on the roads that ran alongside busy transit lines.";

/** What the Reading does for a plain click on `word` in `sentence`: the real lookup + resolver. */
async function encounter(word, sentence) {
  const wordIndex = cs.sentenceWords(sentence).map((w) => w.toLowerCase()).indexOf(word);
  const result = await mw.lookupDictionaryForm(word);
  const outcome = cs.resolveContextSenseOutcome({ surface: word, sentence, wordIndex, entries: result.entries });
  const senses = outcome.status === "resolved" ? [outcome.primary, ...outcome.alternatives] : outcome.candidates;
  return { word, sentence, wordIndex, outcome, senses, target: { sentence, wordIndex, span: [wordIndex, wordIndex] } };
}
const support = unit.contextSupport;
const encounters = {};
for (const item of support) encounters[item.surface] = await encounter(item.surface, item.sentence);
const along = await encounter("alongside", ALONG);

// ---- 1. mapping ------------------------------------------------------------------------------------------------------------
check("1 exactly two authored mappings: attractive, alternative", support.length === 2 && support.map((s) => s.surface).sort().join() === "alternative,attractive");
// relief (final audit 2026-11-12): "the relief rarely lasts" fits both noun:1 (a feeling) and noun:2 (the reducing of something unpleasant); no editor can confidently validate one, so there is NO mapping.
{
  const rel = await encounter("relief", RELIEF);
  check("1 relief has NO mapping and no mapping can match its sentence or sense", !support.some((s) => s.surface === "relief" || s.sentence === RELIEF || s.senseId.startsWith("mw:relief")));
  check("1 relief stays genuinely uncertain: a chooser in which BOTH plausible senses (noun:1 and noun:2) stay reachable", rel.outcome.status === "uncertain" && ["mw:relief:noun:1", "mw:relief:noun:2"].every((id) => rel.senses.some((s) => s.id === id)), rel.outcome.status + " " + rel.senses.map((s) => s.id).join());
  check("1 relief: validatedContextSense selects nothing", sup.validatedContextSense(support, rel.target, rel.senses) === null);
}
for (const item of support) {
  const words = cs.sentenceWords(item.sentence);
  check(`1 ${item.surface}: the sentence is a real sentence of the passage and the word sits at wordIndex ${item.wordIndex}`, sentences.includes(item.sentence) && words[item.wordIndex].toLowerCase() === item.surface, `${words[item.wordIndex]}`);
  const e = encounters[item.surface];
  const hit = sup.validatedContextSense(support, e.target, e.senses);
  check(`1 ${item.surface}: the mapping resolves the exact expected sense ${EXPECTED[item.surface]} (and the id is a real source sense)`, item.senseId === EXPECTED[item.surface] && hit?.sense.id === EXPECTED[item.surface], hit?.sense.id);
  check(`1 ${item.surface}: without the mapping the resolver would have shown a chooser (uncertain) that contains this sense`, e.outcome.status === "uncertain" && e.senses.some((s) => s.id === item.senseId));
  check(`1 ${item.surface}: the mapping stores a pointer only (no definition, gloss, canonical, source or Vietnamese)`, Object.keys(item).sort().join() === "senseCheck,senseId,sentence,surface,wordIndex");
}
check("1 alongside has NO mapping (negative control) and no mapping can match its sentence", !support.some((s) => s.surface === "alongside" || s.sentence === ALONG || s.senseId.startsWith("mw:alongside")));
check("1 alongside stays genuinely uncertain: the resolver shows a chooser with several plausible senses", along.outcome.status === "uncertain" && along.senses.length >= 3);
check("1 alongside: validatedContextSense selects nothing", sup.validatedContextSense(support, along.target, along.senses) === null);

// ---- 2. staleness: never use a stale mapping, never attach another sense -----------------------------------------------------
const att = encounters.attractive, attMap = support.find((s) => s.surface === "attractive");
check("2 correct id + correct fingerprint: accepted", sup.validatedContextSense(support, att.target, att.senses)?.sense.id === attMap.senseId);
check("2 the referenced sense is missing from the source: fallback (null)", sup.validatedContextSense(support, att.target, att.senses.filter((s) => s.id !== attMap.senseId)) === null);
check("2 the source definition changed: fallback (null)", sup.validatedContextSense(support, att.target, att.senses.map((s) => s.id === attMap.senseId ? { ...s, definition: `${s.definition}, very much` } : s)) === null);
check("2 a wrong fingerprint is stale: fallback (null)", sup.validatedContextSense([{ ...attMap, senseCheck: "00000000" }], att.target, att.senses) === null);
const shifted = att.senses.map((s, i, all) => ({ ...s, definition: all[(i + 1) % all.length].definition }));
check("2 positional shift (ids now carry another sense's definition): never attaches the other sense (null)", sup.validatedContextSense(support, att.target, shifted) === null);
check("2 the fingerprint of the OTHER sense never validates this id (the id cannot be silently re-pointed)", sup.validatedContextSense([{ ...attMap, senseId: "mw:attractive:adjective:1" }], att.target, att.senses) === null);
check("2 an empty or missing sense list is safe: fallback (null), no crash", sup.validatedContextSense(support, att.target, []) === null && sup.validatedContextSense(undefined, att.target, att.senses) === null);
check("2 the fingerprint is deterministic and ignores case and spacing", sup.senseFingerprint("Having  A feature") === sup.senseFingerprint("having a feature") && sup.senseFingerprint("a") !== sup.senseFingerprint("b"));

// ---- 3. runtime: only the validated plain click is eligible; larger units never take Context Support -------------------------------
check("3 a different word position in the same sentence uses the existing flow (null)", sup.validatedContextSense(support, { ...att.target, wordIndex: 4, span: [4, 4] }, att.senses) === null);
check("3 a different sentence uses the existing flow (null)", sup.validatedContextSense(support, { ...att.target, sentence: "Faster journeys make driving more attractive." }, att.senses) === null);
check("3 a promoted / chosen larger unit (canonical, source, phrase or multi-word span) never takes Context Support", [{ canonical: "x" }, { source: "wiktionary" }, { phraseId: "p" }, { span: [5, 6] }].every((extra) => sup.validatedContextSense(support, { ...att.target, ...extra }, att.senses) === null));
check("3 an unrelated word (e.g. burden) uses the existing flow", sup.validatedContextSense(support, { sentence: "Planners therefore have several ways to soften the burden.", wordIndex: 8, span: [8, 8] }, att.senses) === null);
for (const item of support) {
  const e = encounters[item.surface];
  const hit = sup.validatedContextSense(support, e.target, e.senses);
  check(`3 ${item.surface}: the chooser is skipped (a unit is shown) and the other senses stay reachable as alternatives`, hit.others.length === e.senses.length - 1 && !hit.others.some((s) => s.id === item.senseId));
}
const session = src("src/components/prototype/reading-session.tsx");
check("3 the session applies it only after the clicked target is established, and falls back to the resolver outcome", /validatedContextSense\(passage\.contextSupport, target, lookup\.senses\)/.test(session) && /else if \((?:lookup\.)?outcome\.status === "resolved"\)/.test(session));
check("3 Context Support does not read Questions state: question state, review and pane never feed the choice of sense", !/validatedContextSense\([^)]*(question|review|pane)/i.test(session));

// ---- 4. save: the exact sense through the existing path --------------------------------------------------------------------------
for (const item of support) {
  const e = encounters[item.surface];
  const { sense, others } = sup.validatedContextSense(support, e.target, e.senses);
  const meaning = ses.sessionMeaningFor(e.target, sense, others);
  const saved = ses.savedItemFor(meaning, "2026-01-01T00:00:00.000Z");
  check(`4 ${item.surface}: saved id is exactly ${item.senseId}; canonical is source-derived; the encountered surface and sentence are kept`, meaning.id === item.senseId && saved.id === item.senseId && saved.word === sense.lemma && saved.sourceWord === item.surface && saved.example === item.sentence && meaning.definition === sense.definition, JSON.stringify(saved));
}
check("4 no new save architecture: the session still saves only through addMeaning -> sessionMeaningFor / savedItemFor", (session.match(/saveWord\(/g) ?? []).length === 1 && /sessionMeaningFor\(target, sense, alternatives, unit\?\.usage(?:, [^)]*)?\)/.test(session));

// ---- 5. gloss: sense-keyed, shared by Reading and Practice, source definition untouched ---------------------------------------------
check("5 attractive and relief have a sense-level gloss (relief's is kept for the chooser/Practice); alternative REUSES the existing curated gloss (still exactly one entry)", PRACTICE_GLOSSES["mw:attractive:adjective:2"]?.gloss === "appealing; having qualities people like" && PRACTICE_GLOSSES["mw:relief:noun:2"]?.gloss === "an easing of a problem" && PRACTICE_GLOSSES["mw:alternative:noun:1"]?.gloss === "another choice" && Object.keys(PRACTICE_GLOSSES).filter((id) => id.startsWith("mw:alternative:")).length === 1);
for (const item of support) {
  const sense = encounters[item.surface].senses.find((s) => s.id === item.senseId);
  check(`5 ${item.surface}: Reading and Practice show the same learner gloss, and the MW definition is not replaced`, ses.readingGloss(sense).text.toLowerCase() === ses.learnerGloss(sense.id, sense.definition).toLowerCase() && ses.readingGloss(sense).controlled && sense.definition === encounters[item.surface].senses.find((s) => s.id === item.senseId).definition && !ses.readingGloss(sense).text.includes(sense.definition));
}

// ---- 6. Vietnamese stays with the exact sense ------------------------------------------------------------------------------------
check("6 Vietnamese is not authored in the mapping or the passage data", !/Vi\b/.test(JSON.stringify(unit.contextSupport)));
{
  const e = encounters.attractive;
  const withVi = e.senses.map((s) => ({ ...s, definitionVi: `VI:${s.id}` }));
  const hit = sup.validatedContextSense(support, e.target, withVi);
  const meaning = ses.sessionMeaningFor(e.target, hit.sense, hit.others);
  check("6 where exact-sense Vietnamese exists it travels with the referenced sense (Context Support on/off cannot change which sense it belongs to)", hit.sense.definitionVi === "VI:mw:attractive:adjective:2" && meaning.definitionVi === "VI:mw:attractive:adjective:2" && ses.savedItemFor(meaning, "x").definitionVi === "VI:mw:attractive:adjective:2");
  const none = sup.validatedContextSense(support, e.target, e.senses);
  check("6 where Vietnamese is unavailable it stays missing (no fallback translation is invented)", none.sense.definitionVi === undefined && ses.savedItemFor(ses.sessionMeaningFor(e.target, none.sense, none.others), "x").definitionVi === undefined);
}

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures > 0 ? 1 : 0);
