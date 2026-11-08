// Targeted checks for Practice surface-aware answers.
//
//   npm run test:practice-surface
//
// A saved meaning has a canonical lexical identity (`word`, with the exact sense id) AND the form the Reading
// sentence contained (`sourceWord`). Meaning-oriented tasks use the first; any task built from the Reading
// sentence must use the second, scoped to exactly the saved target. Offline: real Practice session code, saved
// items built through the real Reading Save mapping, the three Reading passages from the repository. No network.
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadPracticeSession } from "./practice-loader.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
delete process.env.ANTHROPIC_API_KEY;

const href = (path) => pathToFileURL(resolve(ROOT, path)).href;
const ps = await loadPracticeSession(ROOT);
const cs = await import(href("src/lib/reading/context-sense.ts"));
const ses = await import(href("src/lib/reading/session.ts"));

const grab = (text, from, to) => [...text.slice(from, to).matchAll(/^\s+"([^"]{60,})",?\s*$/gm)].map((m) => m[1]);
const rp = readFileSync(resolve(ROOT, "src/data/reading-passages.ts"), "utf8");
const urbanSrc = readFileSync(resolve(ROOT, "src/data/urban-transport.tsx"), "utf8");
const heatAt = rp.indexOf('slug: "urban-heat"'), aiAt = rp.indexOf('slug: "ai-and-learning"');
const sentences = [...grab(urbanSrc, urbanSrc.indexOf("export const paragraphs"), urbanSrc.length).slice(0, 4), ...grab(rp, heatAt, aiAt), ...grab(rp, aiAt, rp.length)].flatMap((p) => cs.splitSentences(p).map((s) => s.trim()));
const sentenceWith = (needle) => sentences.find((s) => s.toLowerCase().includes(needle.toLowerCase()));

let passes = 0, failures = 0;
const check = (name, ok, detail = "") => { if (ok) passes++; else failures++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + detail}`); };

/** A saved item exactly as Reading saves it: the resolved sense + the encountered span of a real sentence. */
function saved({ needle, from, to = from, lemma, id, pos = "noun", definition = "A definition.", source }) {
  const sentence = sentenceWith(needle);
  const words = cs.sentenceWords(sentence).map((w) => w.toLowerCase());
  const start = words.findIndex((_, i) => needle.toLowerCase().split(" ").every((w, k) => words[i + k] === w));
  const at = (word) => start + needle.toLowerCase().split(" ").indexOf(word);
  const sense = { id, lemma, partOfSpeech: pos, definition, ...(source ? { source } : {}) };
  const meaning = ses.sessionMeaningFor({ sentence, span: [at(from), at(to)] }, sense, []);
  return ses.savedItemFor(meaning, "2026-01-01T00:00:00.000Z");
}
const WIKT = { provider: "wiktionary", entry: "x", url: "https://en.wiktionary.org/wiki/x", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/" };

// What Practice did before this change: search for the canonical word. Kept to prove unchanged cases are unchanged.
const legacyBlank = (item) => {
  const context = ps.getMeaningContext(item);
  if (!context) return null;
  const escaped = item.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i").test(context) ? context.replace(new RegExp(`\\b${escaped}\\b`, "i"), "______") : null;
};
const restores = (item) => { const blank = ps.getBlankedExample(item); const answer = ps.getContextAnswer(item); return blank !== null && answer !== null && blank.split("______").length === 2 && blank.replace("______", answer) === ps.getMeaningContext(item); };

// ---- 1. canonical == encountered: behavior is unchanged -----------------------------------------------------------
const limited = saved({ needle: "limited green space", from: "limited", lemma: "limited", id: "mw:limited:adjective:1", pos: "adjective" });
check("1 canonical == surface (`limited`): the blank, the answer and the accepted answers are exactly what they were", ps.getBlankedExample(limited) === legacyBlank(limited) && ps.getContextAnswer(limited) === "limited" && ps.getContextAnswers(limited).join() === "limited" && restores(limited), ps.getBlankedExample(limited));
const dictionarySaved = { id: "mw:revenue:noun:2", word: "revenue", partOfSpeech: "noun", definition: "x", example: "Charges can generate revenue for public transport.", dateAdded: "2026-01-01T00:00:00.000Z" };
check("1 a meaning with no encountered form (saved from the Dictionary): canonical is the form, exactly as before", ps.getBlankedExample(dictionarySaved) === legacyBlank(dictionarySaved) && ps.getContextAnswer(dictionarySaved) === "revenue" && ps.getEncounteredForm(dictionarySaved) === "revenue");

// ---- 2. single-word inflection ----------------------------------------------------------------------------------------
const greater = saved({ needle: "a greater challenge", from: "greater", lemma: "great", id: "mw:great:adjective:2", pos: "adjective" });
check("2 `greater` (canonical `great`): the context task blanks and expects `greater`", greater.word === "great" && greater.sourceWord === "greater" && ps.getBlankedExample(greater)?.includes("becoming a ______ challenge") && ps.getContextAnswer(greater) === "greater" && restores(greater), ps.getBlankedExample(greater));
check("2 `great` is not accepted for a context answer (it does not fit the sentence)", ps.getContextAnswers(greater).join() === "greater" && !ps.getContextAnswers(greater).includes("great"));
check("2 canonical identity is untouched: the saved word and sense id are still `great` / mw:great:adjective:2", greater.word === "great" && greater.id === "mw:great:adjective:2");

// ---- 3. spelling normalisation ------------------------------------------------------------------------------------------------
const hoods = saved({ needle: "In neighbourhoods", from: "neighbourhoods", lemma: "neighborhood", id: "mw:neighborhood:noun:1" });
check("3 British spelling + plural (`neighbourhoods` / canonical `neighborhood`): the task expects what the sentence has", hoods.word === "neighborhood" && ps.getContextAnswer(hoods) === "neighbourhoods" && ps.getBlankedExample(hoods)?.startsWith("In ______ with limited") && restores(hoods), ps.getBlankedExample(hoods));

// ---- 4. multi-word inflection: the whole span is ONE target ------------------------------------------------------------------------
const taken = saved({ needle: "has taken place", from: "taken", to: "place", lemma: "take place", id: "mw:take-place:phrase:1", pos: "phrase", definition: "To happen" });
const takenBlank = ps.getBlankedExample(taken);
check("4 `taken place` (canonical `take place`): the whole encountered span is blanked as one target and expected", taken.word === "take place" && taken.sourceWord === "taken place" && takenBlank?.includes("has ______.") && ps.getContextAnswer(taken) === "taken place" && restores(taken), takenBlank);
check("4 it is never a partial blank (`______ place` / `taken ______`)", !/______ place|taken ______/.test(takenBlank ?? ""));
check("4 `take place` is NOT accepted where the sentence needs `taken place`; the exact sense id is unchanged", !ps.getContextAnswers(taken).includes("take place") && ps.getContextAnswers(taken).join() === "taken place" && taken.id === "mw:take-place:phrase:1");

// ---- 5. hyphen vs space -------------------------------------------------------------------------------------------------------------
const airCond = saved({ needle: "air conditioning and place", from: "air", to: "conditioning", lemma: "air-conditioning", id: "mw:air-conditioning:noun:1", definition: "A system for cooling" });
check("5 `air conditioning` (canonical `air-conditioning`): the context task expects the spaced form the sentence has", airCond.word === "air-conditioning" && ps.getContextAnswer(airCond) === "air conditioning" && !ps.getContextAnswers(airCond).includes("air-conditioning") && ps.getBlankedExample(airCond)?.includes("demand for ______ and place") && restores(airCond), ps.getBlankedExample(airCond));
const hyphenSentence = { ...airCond, example: "The office has air-conditioning installed.", sourceWord: "air conditioning" };
check("5 a hyphen/space difference between the saved form and the sentence still finds the span and keeps the sentence's own text", ps.getContextAnswer(hyphenSentence) === "air-conditioning" && ps.getBlankedExample(hyphenSentence) === "The office has ______ installed." && ps.getContextAnswers(hyphenSentence).includes("air-conditioning") && ps.getContextAnswers(hyphenSentence).includes("air conditioning") && restores(hyphenSentence));

// ---- 6. fallback source: canonical vs encountered ----------------------------------------------------------------------------------
const greenSpace = saved({ needle: "limited green space", from: "green", to: "space", lemma: "greenspace", id: "wikt:greenspace:noun:97d57be0", definition: "An area of undeveloped landscape.", source: WIKT });
check("6 `green space` saved as the compound (canonical `greenspace`, Wiktionary): the context task blanks and expects `green space`", greenSpace.word === "greenspace" && ps.getContextAnswer(greenSpace) === "green space" && ps.getBlankedExample(greenSpace)?.includes("with limited ______ or poorly") && !ps.getContextAnswers(greenSpace).includes("greenspace") && restores(greenSpace), ps.getBlankedExample(greenSpace));
check("6 its source provenance and exact sense id are unchanged", greenSpace.id === "wikt:greenspace:noun:97d57be0" && greenSpace.source?.provider === "wiktionary");

// ---- 7. target scope: a standalone constituent vs the explicitly saved compound ------------------------------------------------------------
const spaceOnly = saved({ needle: "limited green space", from: "space", lemma: "space", id: "mw:space:noun:1" });
const greenOnly = saved({ needle: "limited green space", from: "green", lemma: "green", id: "mw:green:adjective:2", pos: "adjective" });
check("7 saved standalone `space`: only `space` is the target", ps.getContextAnswer(spaceOnly) === "space" && ps.getBlankedExample(spaceOnly)?.includes("limited green ______ or poorly") && restores(spaceOnly), ps.getBlankedExample(spaceOnly));
check("7 saved standalone `green`: only `green` is the target", ps.getContextAnswer(greenOnly) === "green" && ps.getBlankedExample(greenOnly)?.includes("with limited ______ space or") && restores(greenOnly), ps.getBlankedExample(greenOnly));
check("7 the compound and its constituents are three different targets with three different blanks", new Set([ps.getBlankedExample(greenSpace), ps.getBlankedExample(spaceOnly), ps.getBlankedExample(greenOnly)]).size === 3);
const roofOnly = saved({ needle: "Green roofs may", from: "roofs", lemma: "roof", id: "mw:roof:noun:1" });
const greenRoof = saved({ needle: "Green roofs may", from: "green", to: "roofs", lemma: "green roof", id: "wikt:green-roof:noun:06abaea0", source: WIKT });
check("7 standalone `roof` saved from `roofs`: the target is `roofs` only (`Green ______ may ...`)", roofOnly.sourceWord === "roofs" && ps.getContextAnswer(roofOnly) === "roofs" && ps.getBlankedExample(roofOnly)?.startsWith("Green ______ may also help") && restores(roofOnly), ps.getBlankedExample(roofOnly));
check("7 explicitly saved `green roof` (encountered `Green roofs`): the whole span, as written, is the target (`______ may ...`)", greenRoof.sourceWord === "Green roofs" && ps.getContextAnswer(greenRoof) === "Green roofs" && ps.getBlankedExample(greenRoof)?.startsWith("______ may also help") && ps.getContextAnswers(greenRoof).join() === "green roofs" && restores(greenRoof), ps.getBlankedExample(greenRoof));

// ---- 8. the canonical word elsewhere in the sentence cannot become the blank; duplicates -----------------------------------------------------
const duplicate = { ...greenSpace, example: "Space is limited, so green space matters.", sourceWord: "green space" };
check("8 [synthetic sentence] a constituent that also appears earlier does not hijack the blank of the saved compound", ps.getBlankedExample(duplicate) === "Space is limited, so ______ matters." && restores(duplicate), ps.getBlankedExample(duplicate));
const duplicateStandalone = { ...spaceOnly, example: "Space is limited, so green space matters.", sourceWord: "space" };
check("8 [documented limitation] the saved item stores the form, not its position: with the same form twice, the first occurrence is blanked", ps.getBlankedExample(duplicateStandalone) === "______ is limited, so green space matters.");
const absent = { ...greater, example: "A great challenge awaits.", sourceWord: "greater" };
check("8 the encountered form is authoritative: if it is not in the sentence the context task is unavailable (never falls back to a different word)", ps.getBlankedExample(absent) === null && ps.getContextAnswer(absent) === null && ps.getContextAnswers(absent).length === 0);

// ---- 9. meaning-oriented tasks keep the canonical form; context tasks use the surface (code audit of the components) ---------------------------------
const src = (p) => readFileSync(resolve(ROOT, p), "utf8").replace(/\r\n/g, "\n");
const recall = src("src/components/practice/recall-word-exercise.tsx");
const fill = src("src/components/practice/fill-blank-exercise.tsx");
const explain = src("src/components/practice/explain-meaning-exercise.tsx");
const choose = src("src/components/practice/choose-meaning-exercise.tsx");
const feedback = src("src/components/practice/exercise-feedback.tsx");
check("9 meaning -> word (recall) is a lexical-identity task: it still expects the canonical `word`", /normalizeAnswer\(answer\) === normalizeAnswer\(item\.word\)/.test(recall) && !/getContextAnswer/.test(recall));
check("9 fill-in-the-blank grades against the encountered surface, not the canonical word", /getContextAnswers\(item\)\.includes\(normalizeAnswer\(answer\)\)/.test(fill) && !/normalizeAnswer\(item\.word\)/.test(fill));
check("9 the questions that point at \"this sentence\" name the form the sentence contains", /getContextAnswer\(item\) \?\? item\.word/.test(explain) && /getContextAnswer\(item\) \?\? item\.word/.test(choose));
check("9 feedback marks the encountered span in the sentence (not a regex of the canonical word)", /getEncounteredOccurrence\(item\)/.test(feedback) && !/item\.word\.replace/.test(feedback));
check("9 the lexical headings still show the canonical word", /\{item\.word\}/.test(explain) && /\{item\.word\}/.test(choose));
const readingPractice = src("src/lib/reading/practice.ts");
check("9 the Reading's own Day 0 / Day 2 tasks are untouched by this change (they do not use the new helpers)", !/getContextAnswer|getEncounteredOccurrence|getEncounteredForm/.test(readingPractice));

// ---- 10. practice session: the saved item flows through unchanged ----------------------------------------------------------------------------
const session = ps.createPracticeSession([taken]);
const prompt = ps.getNextPracticePrompt(session);
check("10 the saved `take place` item reaches the real Practice session by its own id and canonical word", prompt?.prompt.meaningId === "mw:take-place:phrase:1" && prompt.prompt.meaning.word === "take place" && prompt.prompt.meaning.sourceWord === "taken place");

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures > 0 ? 1 : 0);
