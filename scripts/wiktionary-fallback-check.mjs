// Deterministic checks for the bounded Wiktionary fallback in Reading lexical-unit discovery.
//
//   npm run test:wikt
//
// Offline: Merriam-Webster comes from the captured fixtures (benchmarks/lexical/mw-raw.json and
// mw-units.json); Wiktionary comes from the bounded source subset (src/data/lexical-sources). No network,
// no AI, no key. The only synthetic input is ONE clearly labelled test-only entry used to prove that
// MW wins even if the fallback source also had the unit.
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
delete process.env.ANTHROPIC_API_KEY;
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";

const raw = { ...JSON.parse(readFileSync(resolve(ROOT, "benchmarks/lexical/mw-raw.json"), "utf8")), ...JSON.parse(readFileSync(resolve(ROOT, "benchmarks/lexical/mw-units.json"), "utf8")) };
let mwFetches = 0;
globalThis.fetch = async (url) => {
  const u = String(url);
  if (!u.includes("dictionaryapi.com/api/v3/references/learners/json/")) return new Response("[]", { status: 200 });
  const key = decodeURIComponent(u.split("/json/")[1].split("?")[0]).toLowerCase();
  mwFetches++;
  if (!(key in raw)) throw new Error(`No captured Merriam-Webster response for "${key}"`);
  return new Response(JSON.stringify(raw[key]), { status: 200 });
};

const href = (path) => pathToFileURL(resolve(ROOT, path)).href;
const mw = await import(href("src/lib/dictionary/mw.ts"));
const cs = await import(href("src/lib/reading/context-sense.ts"));
const fb = await import(href("src/lib/dictionary/fallback-wiktionary.ts"));
const { discoverLexicalUnits } = await import(href("src/lib/dictionary/lexical-units.ts"));
const { phraseSuggestions } = await import(href("src/lib/reading/phrase-assist.ts"));
const { WIKTIONARY_SUBSET } = await import(href("src/data/lexical-sources/wiktionary-subset.ts"));

// --- the Reading sentences, from the repository ---
const grab = (text, from, to) => [...text.slice(from, to).matchAll(/^\s+"([^"]{60,})",?\s*$/gm)].map((m) => m[1]);
const rp = readFileSync(resolve(ROOT, "src/data/reading-passages.ts"), "utf8");
const urbanSrc = readFileSync(resolve(ROOT, "src/data/urban-transport.tsx"), "utf8");
const heatAt = rp.indexOf('slug: "urban-heat"'), aiAt = rp.indexOf('slug: "ai-and-learning"');
const sentences = [...grab(urbanSrc, urbanSrc.indexOf("export const paragraphs"), urbanSrc.length).slice(0, 4), ...grab(rp, heatAt, aiAt), ...grab(rp, aiAt, rp.length)].flatMap((p) => cs.splitSentences(p).map((s) => s.trim()));
const sentenceWith = (needle) => sentences.find((s) => s.toLowerCase().includes(needle));

let passes = 0, failures = 0;
const check = (name, ok, detail = "") => { if (ok) passes++; else failures++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + detail}`); };
const wordsOf = (s) => cs.sentenceWords(s).map((w) => w.toLowerCase());
const unitsAt = async (sentence, word, deps) => discoverLexicalUnits(sentence, wordsOf(sentence).indexOf(word), deps);
const brief = (units) => JSON.stringify(units.map((u) => [u.surface, u.canonical, u.source, u.tier]));

// spy: records every surface the fallback source is asked about
const spy = (source = fb.WIKTIONARY_FALLBACK) => { const asked = []; return { asked, find: (s) => { asked.push(s); return source.find(s); }, entries: (c) => source.entries(c) }; };

// ---- 1. source data: bounded, provenance and license present, nothing beyond the whitelist ----------------------
const allowedEntryKeys = new Set(["word", "pos", "url", "kaikki", "forms", "senses"]);
const allowedSenseKeys = new Set(["glosses", "tags", "alt_of", "form_of"]);
check("1 data: bounded subset (4 entries) with source, extraction, edition, capture date and license", WIKTIONARY_SUBSET.entries.length === 4 && WIKTIONARY_SUBSET.source.name === "Wiktionary" && WIKTIONARY_SUBSET.source.extractedBy === "Wiktextract" && WIKTIONARY_SUBSET.source.distributedBy === "Kaikki.org" && /^\d{4}-\d{2}-\d{2}$/.test(WIKTIONARY_SUBSET.source.capturedAt) && WIKTIONARY_SUBSET.source.license === "CC BY-SA 4.0" && WIKTIONARY_SUBSET.source.licenseUrl.includes("creativecommons.org/licenses/by-sa/4.0"), JSON.stringify(WIKTIONARY_SUBSET.source));
check("1 data: only whitelisted fields (no quotations, examples, links, categories, translations, etymology)", WIKTIONARY_SUBSET.entries.every((e) => Object.keys(e).every((k) => allowedEntryKeys.has(k)) && e.senses.every((s) => Object.keys(s).every((k) => allowedSenseKeys.has(k)))), "extra fields present");
check("1 data: every entry has a page URL and a Kaikki source URL", WIKTIONARY_SUBSET.entries.every((e) => e.url.startsWith("https://en.wiktionary.org/wiki/") && e.kaikki.startsWith("https://kaikki.org/dictionary/English/")));
check(`1 data: "urban heat island" was checked against the source and is recorded as absent (not authored)`, WIKTIONARY_SUBSET.verifiedAbsent.some((a) => a.word === "urban heat island" && a.httpStatus === 404) && !WIKTIONARY_SUBSET.entries.some((e) => e.word === "urban heat island"));
check("1 data: glosses carry no ': ' (so display helpers cannot trim a Wiktionary gloss)", WIKTIONARY_SUBSET.entries.every((e) => e.senses.every((s) => !fb.isUsableSense(s) || s.glosses.join(" — ") === s.glosses.join(" — ").split(": ")[0])));

// ---- 2. identity ----------------------------------------------------------------------------------------------------
const roof = WIKTIONARY_SUBSET.entries.find((e) => e.word === "green roof");
const ids = fb.wiktionarySenseIds(roof);
const idList = [...ids.values()];
check("2 identity: ids are wikt:{headword}:{pos}:{hash of gloss}, distinct per sense, never mw:", idList.length === 3 && new Set(idList).size === 3 && idList.every((id) => /^wikt:green-roof:noun:[0-9a-f]{8}$/.test(id)), JSON.stringify(idList));
const reordered = fb.wiktionarySenseIds({ ...roof, senses: [...roof.senses].reverse() });
check("2 identity: reordering the senses does not change any sense's id (position is not identity)", roof.senses.every((s) => ids.get(s) === reordered.get(s)), "ids changed with order");
check("2 identity: deterministic across calls", JSON.stringify([...fb.wiktionarySenseIds(roof).values()]) === JSON.stringify(idList));
const dupeEntry = { ...roof, senses: [roof.senses[0], { ...roof.senses[0] }] };
check("2 identity: two identical glosses never collide", new Set([...fb.wiktionarySenseIds(dupeEntry).values()]).size === 2);

// ---- 3. green space ---------------------------------------------------------------------------------------------------
const gsSentence = sentenceWith("limited green space");
for (const click of ["green", "space"]) {
  const units = await unitsAt(gsSentence, click);
  const u = units.find((x) => x.surface === "green space");
  check(`3 green space: found from a click on "${click}" as canonical "greenspace" from the fallback; surface stays "green space"`, units.length === 1 && u?.canonical === "greenspace" && u.source === "wiktionary" && u.tier === "defined" && u.span.join() === `${wordsOf(gsSentence).indexOf("green")},${wordsOf(gsSentence).indexOf("space")}`, brief(units));
}
const gsOffer = phraseSuggestions(gsSentence, await unitsAt(gsSentence, "green"));
check("3 green space: offered as the explicit 'Check “green space”' (source wiktionary), never applied to the click", gsOffer.length === 1 && gsOffer[0].text === "green space" && gsOffer[0].canonical === "greenspace" && gsOffer[0].source === "wiktionary", JSON.stringify(gsOffer));
const gsEntries = fb.WIKTIONARY_FALLBACK.entries("greenspace");
const gsOutcome = cs.resolveContextSenseOutcome({ surface: "greenspace", sentence: gsSentence, wordIndex: wordsOf(gsSentence).indexOf("green"), entries: gsEntries });
check("3 green space: the unit's one real sense resolves; standalone color senses of `green` are not the answer", gsOutcome?.status === "resolved" && /^wikt:greenspace:noun:[0-9a-f]{8}$/.test(gsOutcome.primary.id) && gsOutcome.primary.lemma === "greenspace" && gsOutcome.primary.definition.startsWith("An area of undeveloped landscape") && gsOutcome.primary.source?.provider === "wiktionary", JSON.stringify(gsOutcome && [gsOutcome.status, gsOutcome.primary?.id]));
const greenAlone = await mw.lookupDictionaryForm("green");
const greenStandalone = cs.resolveContextSenseOutcome({ surface: "green", sentence: gsSentence, wordIndex: wordsOf(gsSentence).indexOf("green"), entries: greenAlone.entries });
check("3 green space: the standalone MW lookup of `green` is unchanged (still uncertain, MW color senses)", greenStandalone?.status === "uncertain" && greenStandalone.candidates.every((s) => s.id.startsWith("mw:green:") && !s.source));
check("3 green space: no adjacent-word invention: a window the source does not list is never a unit", (await unitsAt(gsSentence, "limited")).length === 0 && (await unitsAt(gsSentence, "neighbourhoods")).length === 0);

// ---- 4. green roofs -------------------------------------------------------------------------------------------------------
const grSentence = sentenceWith("green roofs");
for (const click of ["green", "roofs"]) {
  const units = await unitsAt(grSentence, click);
  check(`4 green roofs: found from "${click}"; plural surface -> canonical "green roof" from the source's own forms`, units.length === 1 && units[0].surface === "green roofs" && units[0].canonical === "green roof" && units[0].source === "wiktionary", brief(units));
}
const grEntries = fb.WIKTIONARY_FALLBACK.entries("green roof");
const grOutcome = cs.resolveContextSenseOutcome({ surface: "green roof", sentence: grSentence, wordIndex: 0, entries: grEntries });
check("4 green roofs: three real senses, and the resolver does NOT silently pick #1 (uncertain)", grEntries[0].meanings.length === 3 && grOutcome?.status === "uncertain" && grOutcome.candidates.length === 3 && new Set(grOutcome.candidates.map((s) => s.id)).size === 3 && grOutcome.candidates.every((s) => s.source?.entry === "green roof"), JSON.stringify(grOutcome && [grOutcome.status, grOutcome.candidates?.length]));

// ---- 5. urban heat island ---------------------------------------------------------------------------------------------------
const uhiSentence = sentenceWith("urban heat island");
const uhiUnits = [];
for (const click of ["urban", "heat", "island"]) uhiUnits.push(...(await unitsAt(uhiSentence, click)));
check(`5 urban heat island: no entry in the source and the "heat island" entry's own ellipsis pointer is respected: unsupported, nothing shortened or invented`, uhiUnits.length === 0, brief(uhiUnits));
check(`5 urban heat island: the source does list "heat island" (so the suppression is the ellipsis rule, not a missing entry)`, fb.WIKTIONARY_FALLBACK.find("heat island").length === 1 && fb.WIKTIONARY_FALLBACK.find("heat island")[0].pointsTo.includes("urban heat island"));
const hiSentence = "The heat island is hot.";
const hiUnits = await unitsAt(hiSentence, "heat");
check(`5 "heat island" on its own (no longer expression in the sentence) is a real fallback unit with only its real gloss`, hiUnits.length === 1 && hiUnits[0].canonical === "heat island" && fb.WIKTIONARY_FALLBACK.entries("heat island")[0].meanings.length === 1 && fb.WIKTIONARY_FALLBACK.entries("heat island")[0].meanings[0].definition.startsWith("Any area, populated or not"), brief(hiUnits));

// ---- 6. move around ---------------------------------------------------------------------------------------------------------
const maSentence = sentenceWith("move around");
const maUnits = [];
for (const click of ["move", "around"]) maUnits.push(...(await unitsAt(maSentence, click)));
const maEntries = fb.WIKTIONARY_FALLBACK.entries("move around");
check("6 move around: the entry exists, but its only definition is the moving-house sense; the 'see move, around' note is not a sense", maEntries.length === 1 && maEntries[0].meanings.length === 1 && maEntries[0].meanings[0].definition.startsWith("To relocate to new homes repeatedly"), JSON.stringify(maEntries[0]?.meanings.map((m) => m.definition)));
check("6 move around: an entry existing is not success: with no contextual evidence for that sense the unit is NOT offered (no false confidence)", maUnits.length === 0 && phraseSuggestions(maSentence, maUnits).length === 0, brief(maUnits));
check("6 move around: the source marks the entry as needing context (its non-idiomatic use is the separate words)", fb.WIKTIONARY_FALLBACK.find("move around")[0].needsContext === true);
const maIdiom = "Her family had to move around, relocating to new homes repeatedly.";
check("6 move around: documented V1 limitation: even a sentence that uses the idiom is not offered (idiomatic use cannot be confirmed deterministically; the entry has no examples)", (await unitsAt(maIdiom, "move")).length === 0, brief(await unitsAt(maIdiom, "move")));

// ---- 7. MW controls: MW wins, the fallback is never consulted ----------------------------------------------------------------
const controls = [
  { name: "air conditioning", sentence: sentenceWith("air conditioning and place"), click: "conditioning", canonical: "air conditioning", ids: ["mw:air-conditioning:noun:1"] },
  { name: "taken place -> take place", sentence: sentenceWith("taken place"), click: "taken", canonical: "take place", ids: ["mw:take-place:phrase:1"] },
  { name: "point out", sentence: sentenceWith("point out that"), click: "out", canonical: "point out", ids: ["mw:point:verb:8", "mw:point:verb:9"] },
];
for (const c of controls) {
  const s = spy();
  const units = await unitsAt(c.sentence, c.click, { fallback: s });
  check(`7 MW control "${c.name}": MW unit, and the fallback source was never asked`, units.length >= 1 && units.every((u) => u.source === "merriam-webster") && units.some((u) => u.canonical === c.canonical && u.tier === "defined") && s.asked.length === 0, `${brief(units)} asked=${JSON.stringify(s.asked)}`);
  const lookup = await mw.lookupDictionaryForm(c.canonical);
  const senseIds = "entries" in lookup ? cs.flattenSenses(lookup.entries).map((x) => x.id) : [];
  check(`7 MW control "${c.name}": exact-sense ids unchanged (${c.ids.join(", ")}) and no source field on MW senses`, JSON.stringify(senseIds) === JSON.stringify(c.ids) && "entries" in lookup && cs.flattenSenses(lookup.entries).every((x) => !("source" in x)), JSON.stringify(senseIds));
}
// even if the fallback source ALSO had the unit, MW wins and the fallback is not consulted
const syntheticDuplicate = fb.createWiktionaryFallback({ ...WIKTIONARY_SUBSET, entries: [{ word: "air conditioning", pos: "noun", url: "https://example.invalid/test-only", kaikki: "", forms: [], senses: [{ glosses: ["TEST-ONLY placeholder gloss, used only to prove MW precedence."] }] }] });
const dupSpy = spy(syntheticDuplicate);
const dupUnits = await unitsAt(controls[0].sentence, "conditioning", { fallback: dupSpy });
check("7 precedence: with a (test-only) fallback entry for the same unit, MW is still the only source and the fallback is not consulted", dupUnits.every((u) => u.source === "merriam-webster") && dupSpy.asked.length === 0, `${brief(dupUnits)} asked=${JSON.stringify(dupSpy.asked)}`);
const before = mwFetches;
await unitsAt(gsSentence, "green", { fallback: null });
const withoutFallback = mwFetches - before;
const before2 = mwFetches;
await unitsAt(gsSentence, "green");
check("7 cost: the fallback adds no MW or network requests (it is a local lookup)", mwFetches - before2 === withoutFallback, `${mwFetches - before2} vs ${withoutFallback}`);
check("7 off switch: with the fallback disabled, green space is unsupported again (MW only)", (await unitsAt(gsSentence, "green", { fallback: null })).length === 0);

// ---- 8. collocation controls: nothing is promoted ---------------------------------------------------------------------------
for (const [enc, needle] of [["health risks", "health risks"], ["mental effort", "mental effort"], ["travel habits", "travel habits"], ["air pollution", "air pollution"]]) {
  const sentence = sentenceWith(needle);
  const s = spy();
  const found = [];
  for (const click of enc.split(" ")) found.push(...(await unitsAt(sentence, click, { fallback: s })));
  check(`8 control "${enc}": not a lexical unit from either source, and the fallback source lists nothing for it`, found.length === 0 && fb.WIKTIONARY_FALLBACK.find(enc).length === 0, brief(found));
}
const spy2 = spy();
await unitsAt(gsSentence, "green", { fallback: spy2 });
const gsWords = wordsOf(gsSentence);
check("8 bounded lookup: only windows of 2-4 words that contain the click are ever asked of the source (no free n-gram generation)", spy2.asked.length > 0 && spy2.asked.length <= 9 && spy2.asked.every((surface) => { const n = surface.split(" ").length; return n >= 2 && n <= 4 && gsWords.join(" ").includes(surface) && surface.split(" ").includes("green"); }), JSON.stringify(spy2.asked));

// ---- 9. provenance / attribution -----------------------------------------------------------------------------------------------
const roofSenses = cs.flattenSenses(grEntries);
check("9 attribution: every Wiktionary sense carries source, entry, page URL and CC BY-SA 4.0 with its URL", roofSenses.length === 3 && roofSenses.every((s) => s.source?.provider === "wiktionary" && s.source.entry === "green roof" && s.source.url === "https://en.wiktionary.org/wiki/green_roof" && s.source.license === "CC BY-SA 4.0" && s.source.licenseUrl.includes("creativecommons.org/licenses/by-sa/4.0")), JSON.stringify(roofSenses.map((s) => s.source)));
check("9 attribution: gloss text is verbatim from the source (not rewritten)", roofSenses[0].definition === "A roof of a house or other building which is covered with soil and grass, plants, trees, or other landscaping materials." || roofSenses[0].definition === roof.senses[0].glosses.join(" — "));


// ---- 11. scope --------------------------------------------------------------------------------------------------------------------------
const src = readFileSync(resolve(ROOT, "src/lib/dictionary/lexical-units.ts"), "utf8") + readFileSync(resolve(ROOT, "src/lib/dictionary/fallback-wiktionary.ts"), "utf8");
check("11 scope: no word-specific rule in the fallback code (no green/space/roof/move/around/island literals)", !/["'`](?:green|space|roofs?|move|around|island|greenspace)["'`]/.test(src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")));
check("11 scope: no AI and no network in the fallback adapter", !/anthropic|openai|fetch\(/i.test(readFileSync(resolve(ROOT, "src/lib/dictionary/fallback-wiktionary.ts"), "utf8")));

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures > 0 ? 1 : 0);
