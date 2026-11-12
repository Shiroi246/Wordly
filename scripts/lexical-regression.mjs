// Deterministic regression checks for the Reading lexical pipeline, run on REAL captured
// Merriam-Webster responses (benchmarks/lexical/mw-raw.json). No network, no AI, no keys.
//
//   npm run test:lexical
//   LEXICAL_RECORD=1 npm run test:lexical    capture any word the checks need but the fixture lacks
//                                            (live Merriam-Webster call, key from .env.local)
//
// Every check names the failure class it protects. A word missing from the fixture fails
// loudly instead of being invented.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = resolve(ROOT, "benchmarks/lexical/mw-raw.json");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));

const record = process.env.LEXICAL_RECORD === "1";
if (record) { try { process.loadEnvFile(resolve(ROOT, ".env.local")); } catch { /* key may be set already */ } }
const liveKey = process.env.MERRIAM_WEBSTER_API_KEY;
delete process.env.ANTHROPIC_API_KEY; // never spend AI credit
process.env.MERRIAM_WEBSTER_API_KEY = liveKey ?? "fixture";

const fixtures = existsSync(FIXTURE) ? JSON.parse(readFileSync(FIXTURE, "utf8")) : {};
let captured = 0;
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  const u = String(url);
  // Anything that is not Merriam-Webster (e.g. Datamuse collocations) gets an empty answer.
  if (!u.includes("dictionaryapi.com/api/v3/references/learners/json/")) return new Response("[]", { status: 200 });
  const key = decodeURIComponent(u.split("/json/")[1].split("?")[0]).toLowerCase();
  if (!(key in fixtures)) {
    if (!record || !liveKey) throw new Error(`No captured Merriam-Webster response for "${key}". Capture it with LEXICAL_RECORD=1.`);
    const res = await realFetch(url, init);
    if (!res.ok) throw new Error(`MW status ${res.status} for "${key}"`);
    fixtures[key] = await res.json();
    captured++;
  }
  return new Response(JSON.stringify(fixtures[key]), { status: 200, headers: { "content-type": "application/json" } });
};

const href = (path) => pathToFileURL(resolve(ROOT, path)).href;
const mw = await import(href("src/lib/dictionary/mw.ts"));
const cs = await import(href("src/lib/reading/context-sense.ts"));

let failures = 0, passes = 0;
function check(group, name, ok, detail = "") {
  if (ok) passes++; else failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  [${group}] ${name}${ok ? "" : `  ${detail}`}`);
}

/** Look up a clicked form and resolve it in its sentence, as the Reading page does. */
async function reading(form, sentence) {
  const lookup = await mw.lookupDictionaryForm(form);
  const words = cs.sentenceWords(sentence);
  // For a selected phrase the Reading page passes the index of its first word.
  const wordIndex = words.findIndex((w) => w.toLowerCase() === form.toLowerCase().split(" ")[0]);
  if (!("entries" in lookup)) return { lookup, outcome: null };
  return { lookup, outcome: cs.resolveContextSenseOutcome({ surface: form.toLowerCase(), sentence, wordIndex, entries: lookup.entries }) };
}
const candidateIds = (outcome) => outcome ? (outcome.status === "resolved" ? [outcome.primary, ...outcome.alternatives] : outcome.candidates).map((s) => s.id) : [];
const topSense = (outcome) => outcome && (outcome.status === "resolved" ? outcome.primary : outcome.candidates[0]);

// ---- B/C: run-on (derived) words exist in MW but were dropped by the parser ----------
for (const [form, parent, pos] of [["availability", "available", "noun"], ["environmental", "environment", "adjective"], ["efficiently", "efficient", "adverb"], ["commuters", "commute", "noun"]]) {
  const r = await mw.lookupDictionaryForm(form);
  const d = !("entries" in r) && r.derived;
  check("C run-on", `"${form}" is reported as a form of "${parent}", not as missing`, Boolean(d) && d.parent.word === parent && d.partOfSpeech === pos, JSON.stringify(d));
  check("C run-on", `"${form}" keeps MW's own examples and gets no borrowed definition`, Boolean(d) && d.examples.length > 0 && !("meanings" in d), "");
}
const chatbot = await mw.lookupDictionaryForm("chatbot");
check("B coverage", `"chatbot" (absent from MW) stays not-found and is not mapped to anything`, !("entries" in chatbot) && !chatbot.derived);

// ---- D: form normalisation -------------------------------------------------------
const possessive = await mw.lookupDictionaryForm("student's");
check("D form", `possessive "student's" reaches the entry for "student"`, "entries" in possessive && possessive.entries.some((e) => e.word === "student"));
const judgement = await mw.lookupDictionaryForm("judgement");
check("D form", `British "judgement" reaches the entry for "judgment"`, "entries" in judgement && judgement.entries.some((e) => e.word === "judgment"));
const hood = await mw.lookupDictionaryForm("neighbourhoods");
check("D form", `British plural "neighbourhoods" reaches "neighborhood"`, "entries" in hood && hood.entries.some((e) => e.word === "neighborhood"));
const hour = await mw.lookupDictionaryForm("hour");
check("D form", `a real word with "our" ("hour") is never rewritten`, "entries" in hour && hour.entries.every((e) => e.word === "hour"));

// ---- G/E: homograph and proper-headword pollution of the candidate set -------------
const limitedGreen = await reading("limited", "In neighbourhoods with limited green space or poorly designed housing, the effects may be even more severe.");
check("G candidates", `"limited": the noun "limit" is not a candidate`, !candidateIds(limitedGreen.outcome).some((id) => id.startsWith("mw:limit:noun")), candidateIds(limitedGreen.outcome).join(","));
// CONTRACT CHANGE (Batch 2D, approved 2026-11-11): this used to require "resolved". The adjective won only through the
// part-of-speech cues (a one-sense group outranking the verb "limit"), and the same cues produce confident wrong results
// elsewhere, so part-of-speech/form compatibility may RANK and FILTER candidates but cannot by itself claim an exact
// contextual sense. Best candidate is not a context-resolved sense: the adjective must lead and survive, and nothing may be claimed.
const limitedList = limitedGreen.outcome?.status === "uncertain" ? limitedGreen.outcome.candidates : [];
check("F pos + G", `"limited green space": the adjective leads the candidates but no exact sense is claimed (POS cues alone are not sense evidence)`,
  limitedGreen.outcome?.status === "uncertain" && limitedGreen.outcome.reason === "weak-sense-evidence" && limitedList[0]?.id === "mw:limited:adjective:1" && limitedList.every((s, i) => i === 0 || s.partOfSpeech !== "adjective" || s.id !== "mw:limited:adjective:1") && limitedList.filter((s) => s.partOfSpeech === "verb").every((s) => limitedList.indexOf(s) > 0), JSON.stringify(limitedGreen.outcome && [limitedGreen.outcome.status, candidateIds(limitedGreen.outcome)]));
const limitedIs = await reading("limited", "Green roofs may also help cool buildings and provide additional environmental benefits where ground-level space is limited.");
check("G candidates", `"is limited": the noun "limit" is not a candidate either`, !candidateIds(limitedIs.outcome).some((id) => id.startsWith("mw:limit:noun")));
const limitDictionary = await mw.lookupDictionaryWord("limit");
const dictionaryIds = new Map(cs.flattenSenses(limitDictionary.entries).map((s) => [s.id, s.definition]));
const limitVerbIds = candidateIds(limitedIs.outcome).filter((id) => id.startsWith("mw:limit:verb"));
check("M id integrity", `sense ids of filtered candidates equal the Dictionary page ids (same id, same definition)`, limitVerbIds.length > 0 && limitVerbIds.every((id) => dictionaryIds.has(id)) && cs.flattenSenses((limitedIs.lookup).entries).filter((s) => s.id.startsWith("mw:limit:verb")).every((s) => dictionaryIds.get(s.id) === s.definition));

const greater = await reading("greater", "As cities grow, keeping urban areas comfortable during hot weather is becoming a greater challenge.");
check("D/E proper headword", `lowercase "greater" never offers the proper entry "Greater" (Greater London)`, !candidateIds(greater.outcome).includes("mw:greater:adjective:1"), candidateIds(greater.outcome).join(","));
check("E lemma", `"greater" reaches the adjective "great"`, topSense(greater.outcome)?.lemma === "great" && topSense(greater.outcome)?.partOfSpeech === "adjective");
const greaterLondon = await reading("greater", "Greater London is the largest region in England.");
check("D/E proper headword", `capitalised "Greater" at a sentence start may still reach the proper entry`, candidateIds(greaterLondon.outcome).includes("mw:greater:adjective:1"));

const conditioning = await reading("conditioning", "It can also raise demand for air conditioning and place additional pressure on electricity systems.");
check("G candidates", `"conditioning": none of the 9 noun senses of "condition" are candidates`, !candidateIds(conditioning.outcome).some((id) => id.startsWith("mw:condition:noun")), candidateIds(conditioning.outcome).join(","));
check("J phrase + A span", `a single clicked "conditioning" is looked up as that token (no phrase, no auto-resolution to an unrelated sense)`, conditioning.outcome?.status !== "resolved" && !("derived" in conditioning.lookup && conditioning.lookup.derived));
const airConditioning = await mw.lookupDictionaryForm("air conditioning");
check("C/D hyphenated headword", `selected span "air conditioning" reaches MW's headword "air-conditioning"`, "entries" in airConditioning && airConditioning.entries.some((e) => e.word === "air-conditioning" && e.partOfSpeech === "noun"));
const greenSpace = await mw.lookupDictionaryForm("green space");
check("B coverage", `selected span "green space" (absent from MW) is not-found, not mapped to "green card"`, !("entries" in greenSpace));

// ---- F: POS cues -------------------------------------------------------------------
const make = await reading("make", "The long-term challenge is to design neighbourhoods that combine housing, transport, public space, and vegetation in ways that make cities safer and more comfortable as temperatures rise.");
check("F pos", `relative "that make": never auto-resolved to the noun "make"`, !(make.outcome?.status === "resolved" && make.outcome.primary.partOfSpeech === "noun") && topSense(make.outcome)?.partOfSpeech === "verb", JSON.stringify(topSense(make.outcome)?.id));
const surrounding = await reading("surrounding", "As a result, cities can become warmer than the surrounding countryside, an effect commonly known as the urban heat island.");
check("F pos", `"the surrounding countryside": the adjective, not the noun`, topSense(surrounding.outcome)?.id === "mw:surrounding:adjective:1", JSON.stringify(topSense(surrounding.outcome)?.id));
const green = await reading("green", "In neighbourhoods with limited green space or poorly designed housing, the effects may be even more severe.");
check("F pos", `"limited green space": candidates start with adjective senses, not the colour noun`, topSense(green.outcome)?.partOfSpeech === "adjective" && green.outcome?.status !== "resolved", JSON.stringify(topSense(green.outcome)?.id));
check("G candidates", `"green space": the adjective sense "covered by green grass or other plants" is among the candidates`, candidateIds(green.outcome).includes("mw:green:adjective:2"));

// ---- I/J: idioms must not become confident standalone senses ----------------------
const rather = await reading("rather", "One approach is to use AI as a guide rather than a replacement for the learner.");
// "rather" has several real MW senses (note senses are kept since Batch 2C), so it is uncertain for the ordinary reason; what must hold is
// that it is never confident and that the learner is still told it sits in the listed idiom.
check("I/J idiom", `"rather than": no confident standalone sense, and the idiom is reported`, rather.outcome?.status === "uncertain" && rather.outcome.idiom === "rather than", JSON.stringify(rather.outcome));
const necessarily = await reading("necessarily", "However, completing a task more efficiently does not necessarily mean that more learning has taken place.");
check("I/J idiom", `"not necessarily": no confident standalone sense`, necessarily.outcome?.status === "uncertain" && necessarily.outcome.reason === "part-of-idiom" && necessarily.outcome.idiom === "not necessarily");
const ratherPlain = await reading("rather", "It was rather cold today.");
// Intent: the idiom rule must not fire when the sentence does not contain the idiom. (Plain "rather" used to be "resolved" only because
// the source senses its note definitions were dropped from left a single candidate, which is not contextual evidence.)
check("I/J idiom", `control: plain "rather" (no idiom) is not held back by the idiom rule`, ratherPlain.outcome?.status !== undefined && !ratherPlain.outcome?.idiom && ratherPlain.outcome?.reason !== "part-of-idiom", JSON.stringify(ratherPlain.outcome?.status));

// ---- K: defined run-ons (MW `dros`) are their own lexical items -------------------------
const senseIds = (entries) => cs.flattenSenses(entries).map((s) => s.id);
// Note senses (defined only in a usage note) have their own id namespace "...:n{k}"; the regular positional ids are what must never move.
const regularIds = (entries) => senseIds(entries).filter((id) => !/:n\d+$/.test(id));
const ratherThan = await mw.lookupDictionaryForm("rather than");
const rtEntry = "entries" in ratherThan && ratherThan.entries.length === 1 ? ratherThan.entries[0] : null;
check("K run-on", `selected "rather than" reaches MW's defined run-on as its own entry (not a sense of "rather")`, rtEntry?.word === "rather than" && rtEntry.partOfSpeech === "phrase" && rtEntry.definedRunOn?.parent === "rather", JSON.stringify(rtEntry && { word: rtEntry.word, pos: rtEntry.partOfSpeech, runOn: rtEntry.definedRunOn }));
check("K run-on", `"rather than" keeps its two MW senses separate, with deterministic ids`, rtEntry?.meanings.length === 2 && senseIds([rtEntry]).join() === "mw:rather-than:phrase:1,mw:rather-than:phrase:2", rtEntry && senseIds([rtEntry]).join());
check("K run-on", `"rather than" sense 2 (definition only inside MW's usage note) is recovered with its examples`, Boolean(rtEntry) && /^used to say what is not chosen/i.test(rtEntry.meanings[1].definition) && rtEntry.meanings[1].examples.length > 0 && !rtEntry.meanings[1].grammar, JSON.stringify(rtEntry?.meanings[1]));
check("K run-on", `"rather than" sense 1 is the real MW definition`, Boolean(rtEntry) && /^in place of \(something or someone\)/i.test(rtEntry.meanings[0].definition) && rtEntry.meanings[0].examples.length > 0);
const notNec = await mw.lookupDictionaryForm("not necessarily");
const nnEntry = "entries" in notNec && notNec.entries.length === 1 ? notNec.entries[0] : null;
check("K run-on", `"not necessarily": one usable sense, with the examples MW keeps inside its usage note`, nnEntry?.meanings.length === 1 && /^possibly but not certainly/i.test(nnEntry.meanings[0].definition) && nnEntry.meanings[0].examples.some((e) => e.includes("Seats in the front row")), JSON.stringify(nnEntry?.meanings));
const humanFace = await mw.lookupDictionaryForm("put a human face on");
check("K run-on", `a sense defined only by a sense note is recovered, and the cross-reference pointer under the other headword ("see human") is not a sense`, "entries" in humanFace && humanFace.entries.length === 1 && humanFace.entries[0].meanings.length === 1 && /^If you put a human face on something/.test(humanFace.entries[0].meanings[0].definition), JSON.stringify("entries" in humanFace ? humanFace.entries.map((e) => e.meanings.map((m) => m.definition.slice(0, 30))) : humanFace));

// Standalone lookup stays standalone: a click on one word never returns the phrase.
const ratherAlone = await mw.lookupDictionaryForm("rather");
check("K standalone", `"rather" alone returns only its own senses (no run-on entry, no "rather than" definition)`, "entries" in ratherAlone && ratherAlone.entries.every((e) => !e.definedRunOn && e.word === "rather") && !ratherAlone.entries.some((e) => e.meanings.some((m) => /in place of/i.test(m.definition))) && regularIds(ratherAlone.entries).join() === "mw:rather:adverb:1", JSON.stringify("entries" in ratherAlone && senseIds(ratherAlone.entries)));
check("K standalone", `"rather" still lists "rather than" only as phrase text for recognising it`, "entries" in ratherAlone && ratherAlone.entries.some((e) => e.idioms?.includes("rather than")));
const necAlone = await mw.lookupDictionaryForm("necessarily");
check("K standalone", `"necessarily" alone does not inherit the run-on's definition`, "entries" in necAlone && !necAlone.entries.some((e) => e.definedRunOn || e.meanings.some((m) => /possibly but not certainly/i.test(m.definition))));
const dictRatherThan = await mw.lookupDictionaryWord("rather than");
const dictRather = await mw.lookupDictionaryWord("rather");
check("K dictionary", `Dictionary search for "rather than" reaches the run-on; "rather" is unchanged`, "entries" in dictRatherThan && dictRatherThan.entries[0].word === "rather than" && dictRatherThan.entries[0].meanings.length === 2 && "entries" in dictRather && regularIds(dictRather.entries).join() === "mw:rather:adverb:1");

// Explicit phrase selection: only the run-on's own senses are candidates.
const sentenceRT = "One approach is to use AI as a guide rather than a replacement for the learner.";
const rtSel = await reading("rather than", sentenceRT);
check("K candidates", `selected "rather than": candidates are exactly its own two senses and uncertainty is kept`, rtSel.outcome?.status === "uncertain" && candidateIds(rtSel.outcome).join() === "mw:rather-than:phrase:1,mw:rather-than:phrase:2", JSON.stringify(rtSel.outcome && [rtSel.outcome.status, candidateIds(rtSel.outcome)]));
const nnSel = await reading("not necessarily", "However, completing a task more efficiently does not necessarily mean that more learning has taken place.");
// AMENDED (approved 2026-11-12, selection-claim repair). This used to assert that the selection RESOLVES. An exact-span MW match proves the
// unit EXISTS, not that this sentence instantiates it, and selecting adds no confidence; the same evidence basis also produced the
// confident-wrong "in one" / "the new". So the unit stays directly reachable with its one correct sense, but Wordly does not claim
// contextual lexical-unit identity without independent evidence. The full chain (discovered, reachable, no unrelated target, not
// "Meaning here", learner-selected, saved with exact id and provenance) is `npm run test:selection-claim`.
const nnClaim = await import(href("src/lib/reading/target-claim.ts"));
const nnShown = nnClaim.outcomeForTarget({ surface: "not necessarily", span: [7, 8] }, nnSel.outcome, { unclaimedSelection: true });
check("K candidates", `selected "not necessarily": its single correct sense stays available, without any sense of "necessarily" alone`, nnSel.outcome?.status === "resolved" && nnSel.outcome.primary.id === "mw:not-necessarily:phrase:1" && candidateIds(nnSel.outcome).every((id) => id.startsWith("mw:not-necessarily:")), JSON.stringify(nnSel.outcome && candidateIds(nnSel.outcome)));
check("K candidates", `selected "not necessarily": Wordly does not claim it without independent evidence (a chooser with that one sense, never "Meaning here")`, nnShown?.status === "uncertain" && candidateIds(nnShown).join() === "mw:not-necessarily:phrase:1", JSON.stringify(nnShown && [nnShown.status, candidateIds(nnShown)]));
const ratherClick = await reading("rather", sentenceRT);
check("K single click", `a single click on "rather" still looks up "rather" only (never auto-expands to the phrase)`, candidateIds(ratherClick.outcome).every((id) => id.startsWith("mw:rather:adverb")) && !("entries" in ratherClick.lookup && ratherClick.lookup.entries.some((e) => e.definedRunOn)));

// Phrasal-verb run-ons already exist as senses of the parent verb; the same sense keeps the same id.
const pointOut = await mw.lookupDictionaryForm("point out");
const poEntry = "entries" in pointOut && pointOut.entries.length === 1 ? pointOut.entries[0] : null;
const pointParent = await mw.lookupDictionaryWord("point");
const parentById = new Map(cs.flattenSenses(pointParent.entries).map((s) => [s.id, s]));
check("K identity", `selected "point out" returns its phrasal-verb senses with the SAME ids they have on "point"`, poEntry?.partOfSpeech === "phrasal verb" && poEntry.definedRunOn?.phrasalVerb === true && senseIds([poEntry]).join() === "mw:point:verb:8,mw:point:verb:9" && senseIds([poEntry]).every((id, i) => parentById.get(id)?.definition === cs.flattenSenses([poEntry])[i].definition && parentById.get(id)?.phrase === "point out"), JSON.stringify(poEntry && senseIds([poEntry])));
check("K identity", `ids of the parent verb "point" are unchanged by run-on support (phrasal senses 8 and 9 still labelled "point out")`, parentById.get("mw:point:verb:1")?.definition.startsWith("To show someone where to look") && ["mw:point:verb:8", "mw:point:verb:9"].every((id) => parentById.get(id)?.phrase === "point out") && parentById.get("mw:point:verb:12")?.phrase === "point up");
const actUpon = await mw.lookupDictionaryForm("act upon");
const actOn = await mw.lookupDictionaryForm("act on");
check("K variants", `a slash variant ("act on/upon") is found as "act on" and "act upon", with the parent's ids`, "entries" in actUpon && "entries" in actOn && actUpon.entries[0].word === "act on/upon" && senseIds(actUpon.entries).join() === senseIds(actOn.entries).join() && senseIds(actUpon.entries).every((id) => id.startsWith("mw:act:verb:")));
const again = await mw.lookupDictionaryForm("rather than");
check("K ids", `lookups are deterministic (same run-on, same ids twice)`, "entries" in again && senseIds(again.entries).join() === senseIds([rtEntry]).join());
check("K uros", `undefined run-ons still never inherit a definition (derived form has no meanings)`, !("entries" in (await mw.lookupDictionaryForm("availability"))) && !("meanings" in ((await mw.lookupDictionaryForm("availability")).derived ?? {})));

// ---- L: learner intent is authoritative; examples must fit the form met -----------------------
const { lookupIntent } = await import(href("src/lib/reading/lookup-intent.ts"));
const { exampleForEncounter } = await import(href("src/lib/reading/example-fit.ts"));
const acSentence = "It can also raise demand for air conditioning and place additional pressure on electricity systems.";
const acWords = cs.sentenceWords(acSentence).map((w) => w.toLowerCase());
const iAir = acWords.indexOf("air"), iCond = acWords.indexOf("conditioning");
const clickCond = lookupIntent(acSentence, iCond, iCond);
const clickAir = lookupIntent(acSentence, iAir, iAir);
const selPhrase = lookupIntent(acSentence, iAir, iCond);
check("L intent", `a single click on "conditioning" is exactly "conditioning" (no phrase, no widening)`, clickCond?.surface === "conditioning" && clickCond.phraseId === undefined && clickCond.span.join() === `${iCond},${iCond}`, JSON.stringify(clickCond));
check("L intent", `a single click on "air" is exactly "air"`, clickAir?.surface === "air" && clickAir.phraseId === undefined, JSON.stringify(clickAir));
check("L intent", `an explicit selection "air conditioning" is exactly that span and may use the phrase unit`, selPhrase?.surface === "air conditioning" && selPhrase.span.join() === `${iAir},${iCond}` && selPhrase.phraseId === "reading:phrase:air-conditioning", JSON.stringify(selPhrase));
check("L intent", `a selection is the learner's span in either drag direction`, JSON.stringify(lookupIntent(acSentence, iCond, iAir)) === JSON.stringify(selPhrase));
const ccSentence = "Some cities have introduced congestion charges to reduce traffic.";
const ccWords = cs.sentenceWords(ccSentence);
const ccSel = lookupIntent(ccSentence, ccWords.indexOf("congestion"), ccWords.indexOf("charges"));
check("L intent", `a phrase unit never rewrites the selected span ("congestion charges" stays as selected)`, ccSel?.surface === "congestion charges" && ccSel.phraseId === "prototype:phrase:congestion-charge", JSON.stringify(ccSel));
check("L intent", `a span that is not an exact phrase unit gets no phrase id ("demand for air")`, lookupIntent(acSentence, acWords.indexOf("demand"), iAir)?.phraseId === undefined);
check("L intent", `a partial overlap with a phrase unit gets no phrase id ("air conditioning and")`, lookupIntent(acSentence, iAir, iCond + 1)?.phraseId === undefined);

// The dictionary lookup for the clicked token must not bring in the phrase either (real captured MW data).
const condClick = await reading("conditioning", acSentence);
check("L lookup", `looking up "conditioning" returns senses of "conditioning"/"condition" only, never the "air conditioning" entry`, candidateIds(condClick.outcome).length > 0 && candidateIds(condClick.outcome).every((id) => /^mw:condition(ing)?:/.test(id)) && !("entries" in condClick.lookup && condClick.lookup.entries.some((e) => /air/.test(e.word))), JSON.stringify(candidateIds(condClick.outcome)));

// Example fit: "greater" keeps its lemma/POS, but the lemma's example is not offered unless it uses the form.
const greaterSentence = "As cities grow, keeping urban areas comfortable during hot weather is becoming a greater challenge.";
const greaterRes = await reading("greater", greaterSentence);
const greaterTop = topSense(greaterRes.outcome);
check("L morphology", `"greater" still resolves to great · adjective with a size/degree sense candidate (no regression)`, greaterTop?.lemma === "great" && greaterTop.partOfSpeech === "adjective" && candidateIds(greaterRes.outcome).includes("mw:great:adjective:2"), JSON.stringify(candidateIds(greaterRes.outcome)));
check("L example", `"greater": the lemma example "all creatures great and small" is NOT offered as Another example`, greaterTop?.example === "all creatures great and small" && exampleForEncounter(greaterTop, "greater", greaterSentence) === null);
check("L example", `the headword form itself keeps its example ("great")`, exampleForEncounter({ lemma: "great", example: "all creatures great and small" }, "great", "It was a great day.") === "all creatures great and small");
check("L example", `an example that uses the encountered form is kept ("greater")`, exampleForEncounter({ lemma: "great", example: "A greater effort is needed." }, "greater", greaterSentence) === "A greater effort is needed.");
check("L example", `whole-word match only: "limited" is not satisfied by "unlimited"`, exampleForEncounter({ lemma: "limit", example: "unlimited access" }, "limited", "x") === null && exampleForEncounter({ lemma: "limit", example: "a limited supply" }, "limited", "x") === "a limited supply");
check("L example", `the Reading sentence is never repeated as an example`, exampleForEncounter({ lemma: "great", example: greaterSentence }, "great", greaterSentence) === null);
check("L example", `no example means nothing is shown (nothing generated)`, exampleForEncounter({ lemma: "green" }, "green", "x") === null);

// Resolver: "green" in "limited green space" has no sense-specific evidence; it must stay uncertain.
const greenSentence = "In neighbourhoods with limited green space or poorly designed housing, the effects may be even more severe.";
const greenRes = await reading("green", greenSentence);
check("L resolver", `"green" in "limited green space" is NOT auto-resolved (no sense has real evidence in this sentence)`, greenRes.outcome?.status === "uncertain", JSON.stringify(greenRes.outcome && [greenRes.outcome.status, greenRes.outcome.reason]));

// ---- M: uncertainty is a learner choice; phrases are offered, never imposed -----------------------------------
const { phraseSuggestions } = await import(href("src/lib/reading/phrase-assist.ts"));
const { senseChoices, MAX_SENSE_CHOICES } = await import(href("src/lib/reading/sense-choices.ts"));

// "green": no sense has evidence, so the learner chooses among real senses; none is preselected or ranked as "likely".
const greenCands = greenRes.outcome?.status === "uncertain" ? greenRes.outcome.candidates : [];
const greenChoices = senseChoices(greenCands);
check("M choices", `"green": uncertain, with a short list (2-${MAX_SENSE_CHOICES}) of real dictionary senses to choose from`, greenChoices.length >= 2 && greenChoices.length <= MAX_SENSE_CHOICES && greenChoices.every((s) => greenCands.some((c) => c.id === s.id && c.definition === s.definition) && s.id.startsWith("mw:green:")), JSON.stringify(greenChoices.map((s) => s.id)));
check("M choices", `a chosen sense keeps its real stable id and its own definition (the existing save path takes it as is)`, greenChoices.every((s) => /^mw:green:(adjective|noun):\d+$/.test(s.id) && s.definition.length > 0));
const panelSource = readFileSync(resolve(ROOT, "src/components/prototype/reading-panel.tsx"), "utf8");
check("M panel", `Reading never labels a dictionary-order candidate "Likely meaning here"`, !panelSource.includes("Likely meaning here"));
check("M panel", `the uncertain state says Wordly is not sure, lets the learner pick, and has no save button before a meaning is chosen`, panelSource.includes("isn’t sure which meaning “{selection.surface}” has here") && /if \(chosen\) return \(/.test(panelSource) && panelSource.indexOf("isn’t sure which meaning “{selection.surface}” has here") > panelSource.indexOf('label="Add this meaning" onClick={() => onAdd(chosen'));

// Phrase assist: the click stays the token; the phrase is only a verified suggestion with its own span.
// (Neighbour lookups and inflection are covered by `npm run test:units`; here only already-captured words are used.)
const { lookupUnitEvidence } = mw;
const { matchLexicalUnits } = await import(href("src/lib/reading/lexical-unit.ts"));
const unitsFrom = (words, index, evidence) => matchLexicalUnits(words, index, () => new Set(), [...evidence.defined.map((phrase) => ({ phrase, tier: "defined" })), ...evidence.mentioned.map((phrase) => ({ phrase, tier: "mentioned" }))]);
const condEvidence = await lookupUnitEvidence("conditioning");
check("M phrase", `MW's own response for "conditioning" defines "air conditioning" (verification costs no extra request)`, condEvidence.defined.includes("air conditioning"), JSON.stringify(condEvidence.defined));
const condUnits = unitsFrom(acWords, iCond, condEvidence);
const sug = phraseSuggestions(acSentence, condUnits);
check("M phrase", `click on "conditioning" offers "air conditioning" with that exact span; the click's own intent is unchanged`, sug.length === 1 && sug[0].text === "air conditioning" && sug[0].canonical === "air conditioning" && sug[0].span.join() === `${iAir},${iCond}` && lookupIntent(acSentence, iCond, iCond).surface === "conditioning", JSON.stringify(sug));
const chosenPhrase = lookupIntent(acSentence, sug[0].span[0], sug[0].span[1]);
check("M phrase", `choosing the suggestion is an explicit phrase intent, same as dragging it`, chosenPhrase?.surface === "air conditioning" && JSON.stringify(chosenPhrase) === JSON.stringify(selPhrase), JSON.stringify(chosenPhrase));
const airLookup = await mw.lookupDictionaryForm("air conditioning");
check("M phrase", `the suggested phrase resolves to MW's own "air conditioning" senses (cooling), not a sense of "condition"`, "entries" in airLookup && airLookup.entries.every((e) => /^air.conditioning$/.test(e.word)) && /cool/i.test(airLookup.entries[0].meanings[0].definition), JSON.stringify("entries" in airLookup && airLookup.entries.map((e) => e.word)));
const ratherWords = cs.sentenceWords(sentenceRT).map((w) => w.toLowerCase());
const ratherSug = phraseSuggestions(sentenceRT, unitsFrom(ratherWords, ratherWords.indexOf("rather"), await lookupUnitEvidence("rather")));
check("M phrase", `a non-curated verified phrase is offered by the same rule (click "rather" offers "rather than")`, ratherSug.some((p) => p.text === "rather than"), JSON.stringify(ratherSug));
const greenWords = cs.sentenceWords(greenSentence).map((w) => w.toLowerCase());
check("M phrase", `no MW evidence, no suggestion ("green" in "limited green space")`, phraseSuggestions(greenSentence, unitsFrom(greenWords, greenWords.indexOf("green"), await lookupUnitEvidence("green"))).length === 0);
check("M phrase", `evidence for a phrase that is not in the sentence, or does not include the click, is never a unit`, unitsFrom(acWords, iCond, { defined: ["green light", "demand for"], mentioned: [] }).length === 0 && unitsFrom(acWords, acWords.indexOf("pressure"), condEvidence).length === 0);

if (captured > 0) { writeFileSync(FIXTURE, JSON.stringify(fixtures)); console.log(`\nCaptured ${captured} new Merriam-Webster response(s) into benchmarks/lexical/mw-raw.json`); }
console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures > 0 ? 1 : 0);
