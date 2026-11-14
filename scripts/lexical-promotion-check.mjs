// Focused checks for lexical-unit PROMOTION (the semantic-target contract) and the minimum-explanation model.
//
//   npm run test:promotion
//
// Offline: Merriam-Webster from the captured fixtures (mw-raw.json + mw-units.json), Wiktionary from the
// bounded source subset. No network, no AI, no key.
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
delete process.env.ANTHROPIC_API_KEY;
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";

const raw = { ...JSON.parse(readFileSync(resolve(ROOT, "benchmarks/lexical/mw-raw.json"), "utf8")), ...JSON.parse(readFileSync(resolve(ROOT, "benchmarks/lexical/mw-units.json"), "utf8")), ...JSON.parse(readFileSync(resolve(ROOT, "benchmarks/semantic-target/mw-captures.json"), "utf8")) };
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
const { discoverLexicalUnits } = await import(href("src/lib/dictionary/lexical-units.ts"));
const { promotableUnit, promotedTarget } = await import(href("src/lib/reading/unit-promotion.ts"));
const { decideUnitRole, meaningOf, glossHead } = await import(href("src/lib/reading/unit-role.ts"));
const { phraseSuggestions } = await import(href("src/lib/reading/phrase-assist.ts"));
const ses = await import(href("src/lib/reading/session.ts"));
const fit = await import(href("src/lib/reading/example-fit.ts"));
const { WIKTIONARY_SUBSET } = await import(href("src/data/lexical-sources/wiktionary-subset.ts"));
const { WIKTIONARY_SHORT_GLOSSES } = await import(href("src/data/lexical-sources/wiktionary-short-glosses.ts"));

const grab = (text, from, to) => [...text.slice(from, to).matchAll(/^\s+"([^"]{60,})",?\s*$/gm)].map((m) => m[1]);
const rp = readFileSync(resolve(ROOT, "src/data/reading-passages.ts"), "utf8");
const urbanSrc = readFileSync(resolve(ROOT, "src/data/urban-transport.tsx"), "utf8");
const heatAt = rp.indexOf('slug: "urban-heat"'), aiAt = rp.indexOf('slug: "ai-and-learning"');
const citiesSrc = readFileSync(resolve(ROOT, "src/data/cities-congestion.ts"), "utf8");
const sentences = [...grab(urbanSrc, urbanSrc.indexOf("export const paragraphs"), urbanSrc.length).slice(0, 4), ...grab(rp, heatAt, aiAt), ...grab(rp, aiAt, rp.length), ...grab(citiesSrc, citiesSrc.indexOf("paragraphs: ["), citiesSrc.indexOf("sourceNotes"))].flatMap((p) => cs.splitSentences(p).map((s) => s.trim()));
const sentenceWith = (needle) => sentences.find((s) => s.toLowerCase().includes(needle.toLowerCase()));
const wordsOf = (s) => cs.sentenceWords(s).map((w) => w.toLowerCase());

let passes = 0, failures = 0;
const check = (name, ok, detail = "") => { if (ok) passes++; else failures++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + detail}`); };

/** What the Reading does for a click: discover units, promote a PRIMARY one, otherwise stay on the word and offer the rest. */
async function click(needle, word, deps) {
  const sentence = sentenceWith(needle);
  const index = wordsOf(sentence).indexOf(word);
  const units = await discoverLexicalUnits(sentence, index, deps);
  const unit = promotableUnit(units, index);
  const base = { sentence, wordIndex: index, anchorId: `reading-word-${index}` };
  const offers = unit ? [] : phraseSuggestions(sentence, units.filter((u) => u.role !== "primary")).filter((o) => o.span[0] <= index && index <= o.span[1]);
  return { sentence, index, units, unit, base, offers, target: unit ? promotedTarget(base, unit) : null };
}
const brief = (t) => JSON.stringify(t && [t.surface, t.canonical ?? null, t.source ?? "mw", t.span]);
const roleOf = (r) => r.units.find((u) => u.span[0] <= r.index && r.index <= u.span[1]);
/** The target after the learner explicitly chooses an offered unit (what pickSpan builds). */
const chosenOffer = (r, offer) => promotedTarget(r.base, { surface: offer.text, span: offer.span, canonical: offer.canonical, source: offer.source, tier: "defined", role: "primary", basis: "undecided" });

// ---- 1. PROMOTE: the clicked word cannot represent the use -----------------------------------------------------------------------
for (const [needle, word, surface, canonical, basis] of [
  ["taken place", "taken", "taken place", "take place", "no-standalone-support"],
  ["taken place", "place", "taken place", "take place", "no-standalone-support"],
  ["point out that", "point", "point out", undefined, "phrasal-verb"],
  ["point out that", "out", "point out", undefined, "phrasal-verb"],
  ["rather than a replacement", "rather", "rather than", undefined, "no-standalone-support"],
  ["rather than a replacement", "than", "rather than", undefined, "no-standalone-support"],
  ["air conditioning and place", "conditioning", "air conditioning", undefined, "no-standalone-support"],
]) {
  const r = await click(needle, word);
  check(`1 promote "${surface}" from "${word}" (${basis}); surface as written, MW, the click is not modified`, r.target?.surface === surface && r.target.canonical === canonical && !r.target.source && roleOf(r)?.basis === basis && r.base.wordIndex === r.index && r.target.span[0] <= r.index && r.index <= r.target.span[1], `${brief(r.target)} ${roleOf(r)?.basis}`);
}

// ---- 1b. SOURCE EVIDENCE OF LITERAL USE: the dictionary's own examples for the word already use it in this frame ----------------------------------
// `farther from work`: MW lists the idiom `far from` (= certainly not) under `far`, but its own examples for `far` use `far from` literally
// ("wandered far from home"), so the clicked word represents itself and the idiom must not take over. Structural, not a word list.
const farther = await click("move farther from work", "farther");
check("1b `farther from work`: the idiom `far from` is NOT promoted; the click stays `farther` (literal-use-attested)", farther.unit === undefined && farther.target === null && roleOf(farther)?.role === "secondary" && roleOf(farther).basis === "literal-use-attested", `${farther.unit?.canonical} ${JSON.stringify(roleOf(farther))}`);
check("1b the idiom stays reachable as an offer (never disabled), never as the primary target", farther.offers.some((o) => o.canonical === "far from"), JSON.stringify(farther.offers.map((o) => o.canonical)));
// A genuine idiomatic use of the same words (synthetic sentence; the real MW responses are captured): the same structural rule applies, and the expression is still offered.
const idiomSentence = "The result is far from perfect.";
const idiomIndex = wordsOf(idiomSentence).indexOf("far");
const idiomUnits = await discoverLexicalUnits(idiomSentence, idiomIndex);
const idiomOffers = phraseSuggestions(idiomSentence, idiomUnits.filter((u) => u.role !== "primary")).filter((o) => o.span[0] <= idiomIndex && idiomIndex <= o.span[1]);
check("1b guard: `far from perfect` keeps the expression available: click `far` stays `far` and `far from` is offered (the rule demotes, it does not delete)", promotableUnit(idiomUnits, idiomIndex) === undefined && idiomOffers.some((o) => o.canonical === "far from"), JSON.stringify(idiomUnits));
// The rule itself, on its own (pure): contiguous, in order, from the word's own examples only.
const roleBase = { unit: { tier: "defined", surface: "far from", canonical: "far from" }, clickedWords: ["farther", "far"], phrasalVerb: false, unitGlosses: ["certainly not"], ownGlosses: ["to or at a more distant place"] };
check("1b rule: no own example uses the unit -> the existing decision stands (primary, no-standalone-support)", decideUnitRole({ ...roleBase, ownExamples: ["She lives far away.", "He is far taller, from what I saw."] }).role === "primary" && decideUnitRole({ ...roleBase }).role === "primary");
check("1b rule: an own example that uses the unit's words contiguously and in order -> secondary (literal-use-attested)", (() => { const d = decideUnitRole({ ...roleBase, ownExamples: ["The dog wandered far from home."] }); return d.role === "secondary" && d.basis === "literal-use-attested"; })());
check("1b rule: a phrasal verb is decided earlier by MW metadata and is never demoted by this rule", decideUnitRole({ ...roleBase, unit: { tier: "defined", surface: "point out", canonical: "point out" }, phrasalVerb: true, ownExamples: ["Please point out the mistake."] }).basis === "phrasal-verb");

// ---- 2. ASYMMETRY: the same unit, a different clicked constituent -----------------------------------------------------------------
const cond = await click("air conditioning and place", "conditioning");
const air = await click("air conditioning and place", "air");
check("2 same unit, different click: `conditioning` promotes `air conditioning`, `air` stays `air`", cond.unit?.canonical === "air conditioning" && air.unit === undefined, `${brief(cond.target)} / ${air.unit?.canonical}`);
check("2 `air` is secondary because the unit's own definition is built from the word air (word-in-definition), and the unit is OFFERED", roleOf(air)?.role === "secondary" && roleOf(air).basis === "word-in-definition" && air.offers.length === 1 && air.offers[0].canonical === "air conditioning" && air.offers[0].text === "air conditioning", JSON.stringify([roleOf(air)?.basis, air.offers.map((o) => o.text)]));

// ---- 3. DO NOT PROMOTE: compositional compounds and ambiguous units; the unit is OFFERED -----------------------------------------------------
for (const [needle, word, canonical, source, basis] of [
  ["Green roofs may", "roofs", "green roof", "wiktionary", "word-in-definition"],
  ["Green roofs may", "green", "green roof", "wiktionary", "shared-meaning"],
  ["limited green space", "space", "greenspace", "wiktionary", "head-retained"],
  ["limited green space", "green", "greenspace", "wiktionary", "head-retained"],
  ["artificial intelligence", "artificial", "artificial intelligence", "merriam-webster", "shared-meaning"],
  ["artificial intelligence", "intelligence", "artificial intelligence", "merriam-webster", "word-in-definition"],
  ["For example, a chatbot", "example", "for example", "merriam-webster", "productive-frame"],
  ["does not necessarily", "necessarily", "not necessarily", "merriam-webster", "productive-frame"],
  ["does not necessarily", "not", "not necessarily", "merriam-webster", "productive-frame"],
]) {
  const r = await click(needle, word);
  const offer = r.offers.find((o) => o.canonical === canonical);
  check(`3 "${word}" is NOT replaced by \`${canonical}\` (${basis}); the unit is offered ("Also here")`, r.unit === undefined && r.target === null && roleOf(r)?.basis === basis && offer?.source === source, `${r.unit?.canonical} ${roleOf(r)?.basis} offers=${JSON.stringify(r.offers.map((o) => o.text))}`);
}

// ---- 4. choosing an offered unit is explicit, and then the normal exact-sense behavior applies ------------------------------------------------
const roofs = await click("Green roofs may", "roofs");
const roofOffer = roofs.offers[0];
const roofTarget = chosenOffer(roofs, roofOffer);
check("4 offered `green roofs` -> chosen: surface as written, canonical `green roof`, Wiktionary; no sense chosen by the target", roofTarget.surface === "green roofs" && roofTarget.canonical === "green roof" && roofTarget.source === "wiktionary" && !("id" in roofTarget), brief(roofTarget));
const roofEntries = fb.WIKTIONARY_FALLBACK.entries(roofTarget.canonical);
const roofOutcome = cs.resolveContextSenseOutcome({ surface: roofTarget.canonical, sentence: roofs.sentence, wordIndex: roofTarget.wordIndex, entries: roofEntries });
check("4 after choosing `green roof` the three senses are offered to the learner (uncertain, not silently #1)", roofOutcome?.status === "uncertain" && roofOutcome.candidates.length === 3 && roofOutcome.candidates.every((s) => s.id.startsWith("wikt:green-roof:")));
const gsClick = await click("limited green space", "space");
const gsTarget = chosenOffer(gsClick, gsClick.offers[0]);
const gsSense = cs.resolveContextSenseOutcome({ surface: gsTarget.canonical, sentence: gsClick.sentence, wordIndex: gsTarget.wordIndex, entries: fb.WIKTIONARY_FALLBACK.entries(gsTarget.canonical) });
check("4 after choosing `green space` its one real Wiktionary sense resolves, with its own id", gsTarget.canonical === "greenspace" && gsSense?.status === "resolved" && gsSense.primary.id.startsWith("wikt:greenspace:"));
const takeClick = await click("taken place", "taken");
const takeSense = cs.resolveContextSenseOutcome({ surface: "take place", sentence: takeClick.sentence, wordIndex: takeClick.target.wordIndex, entries: (await mw.lookupDictionaryForm(takeClick.target.canonical)).entries });
check("4 promoted `taken place`: the MW unit's one sense is shown directly, not standalone `take`/`place`", takeSense?.status === "resolved" && takeSense.primary.id === "mw:take-place:phrase:1" && takeSense.alternatives.length === 0);

// ---- 5. the standalone click is explained as itself --------------------------------------------------------------------------------------------
const roofsStandalone = cs.resolveContextSenseOutcome({ surface: "roofs", sentence: roofs.sentence, wordIndex: roofs.index, entries: (await mw.lookupDictionaryForm("roofs")).entries });
const roofCands = roofsStandalone.status === "resolved" ? [roofsStandalone.primary, ...roofsStandalone.alternatives] : roofsStandalone.candidates;
check("9 click `roofs` is explained as `roof` (its own MW senses), never as `green roof`", roofCands.length > 0 && roofCands.every((x) => x.lemma === "roof" && x.id.startsWith("mw:roof:")), JSON.stringify(roofCands.map((x) => x.id)));

// ---- 6. weak evidence, collocations, unsupported ----------------------------------------------------------------------------------------------------
for (const [needle, words, why] of [
  ["quality of life", ["quality", "life"], "mentioned-only (stems/example evidence)"],
  ["as a result", ["result"], "mentioned-only (stems/example evidence)"],
  ["public transport", ["public", "transport"], "mentioned-only (variant stem)"],
  ["health risks", ["health", "risks"], "ordinary collocation"],
  ["mental effort", ["mental", "effort"], "ordinary collocation"],
  ["travel habits", ["travel", "habits"], "ordinary collocation"],
  ["air pollution", ["air", "pollution"], "ordinary composition"],
  ["urban heat island", ["urban", "heat", "island"], "no source entry (ellipsis rule)"],
  ["move around", ["move", "around"], "no usable sense (idiomatic-only entry)"],
]) {
  for (const word of words) {
    const r = await click(needle, word);
    check(`6 no promotion for "${needle}" from "${word}" (${why})`, r.unit === undefined && r.target === null, brief(r.target));
  }
}
const qol = await click("quality of life", "quality");
check("6 weak evidence stays discoverable and is only ever secondary (never primary)", qol.units.some((u) => u.tier === "mentioned" && u.canonical === "quality of life" && u.role === "secondary" && u.basis === "weak-evidence"));
check("6 weak evidence corroborated by a curated unit is still offered (`Also here`)", qol.offers.some((o) => o.canonical === "quality of life"), JSON.stringify(qol.offers.map((o) => o.text)));
for (const [needle, word] of [["health risks", "health"], ["mental effort", "mental"], ["travel habits", "travel"], ["urban heat island", "heat"], ["move around", "move"]]) {
  const r = await click(needle, word);
  check(`6 nothing is offered either for "${word}" in "${needle}" (not a unit in any source)`, r.offers.length === 0 && r.units.every((u) => u.tier !== "defined"), JSON.stringify(r.units.map((u) => u.canonical)));
}
const clickElsewhere = await click("taken place", "learning");
check("6 a click on a word outside any unit is not promoted", clickElsewhere.unit === undefined);

// ---- 7. MW stays primary ------------------------------------------------------------------------------------------------------------------------------
const asked = []; const spy = { find: (s) => { asked.push(s); return fb.WIKTIONARY_FALLBACK.find(s); }, entries: (c) => fb.WIKTIONARY_FALLBACK.entries(c) };
for (const [needle, word] of [["air conditioning and place", "conditioning"], ["taken place", "taken"], ["point out that", "out"]]) {
  asked.length = 0;
  const r = await click(needle, word, { fallback: spy });
  check(`7 MW unit promoted and the fallback source is never asked ("${needle}")`, r.unit && r.unit.source === "merriam-webster" && !r.target.source && asked.length === 0, `${brief(r.target)} asked=${JSON.stringify(asked)}`);
}
const gsFromWikt = await click("limited green space", "space");
check("7 source does not decide the role: a Wiktionary unit is secondary here because of the clicked word, and MW units are secondary too (see section 3)", roleOf(gsFromWikt)?.source === "wiktionary" && roleOf(gsFromWikt).role === "secondary" && roleOf(air).source === "merriam-webster" && roleOf(air).role === "secondary");

// ---- 8. the decision function itself (SYNTHETIC inputs: they test the mechanism, not a Reading case) ------------------------------------------------
const unit = (surface, tier = "defined") => ({ surface, tier });
const decide = (u, o) => decideUnitRole({ unit: u, clickedWords: [], phrasalVerb: false, unitGlosses: ["x"], ownGlosses: ["y"], ...o });
check("8 [synthetic] weak evidence is never primary, whatever else is true", decide(unit("a b", "mentioned"), { phrasalVerb: true }).role === "secondary");
check("8 [synthetic] a phrasal verb is primary even when the word's own senses overlap heavily (the particle changes the meaning)", (() => { const r = decide(unit("look up"), { phrasalVerb: true, clickedWords: ["look"], unitGlosses: ["to search for information"], ownGlosses: ["to search for information in a book"] }); return r.role === "primary" && r.basis === "phrasal-verb"; })());
check("8 [synthetic] a productive frame (function word + one content word) is never promoted, even with no shared meaning", ["in time", "on purpose", "no longer", "at once"].every((surface) => decide(unit(surface), { unitGlosses: ["totally unrelated words"], ownGlosses: ["nothing in common here"] }).basis === "productive-frame"));
check("8 [synthetic] more than one content word after the function word is not a productive frame", decide(unit("in spite of"), { unitGlosses: ["despite"], ownGlosses: ["a feeling of dislike"] }).basis !== "productive-frame");
check("8 [synthetic] no definition to compare: conservative, never promoted", decide(unit("take off"), { unitGlosses: [] }).basis === "no-definition" && decide(unit("take off"), { ownGlosses: [] }).basis === "no-definition");
check("8 [synthetic] vetoes: word in the definition, head term retained, shared vocabulary each keep the click primary", decide(unit("blue sky"), { clickedWords: ["sky"], unitGlosses: ["the sky when clear"], ownGlosses: ["space above earth"] }).basis === "word-in-definition" && decide(unit("red barn"), { clickedWords: ["barn"], unitGlosses: ["a building for farm animals"], ownGlosses: ["a large building on a farm"] }).basis === "head-retained" && decide(unit("quick fox"), { clickedWords: ["quick"], unitGlosses: ["a clever hunting animal"], ownGlosses: ["fast clever hunting"] }).basis === "shared-meaning");
check("8 [synthetic] nothing accounts for the unit: primary by absence of adequacy evidence (the documented weak point)", (() => { const r = decide(unit("kick bucket"), { clickedWords: ["kick"], unitGlosses: ["to die"], ownGlosses: ["to strike with the foot"] }); return r.role === "primary" && r.basis === "no-standalone-support"; })());
check("8 usage notes after an em dash are not meaning; a leading dash is a whole definition", meaningOf("a system for cooling —often used before another noun —abbr. AC") === "a system for cooling" && meaningOf("—used to introduce a statement") === "used to introduce a statement" && glossHead("A roof of a house") === "roof" && glossHead("Used to say what is not chosen") === null);

// ---- 9. short gloss: learner-facing support, separate from the source definition -----------------------------------------------------
const roofSource = WIKTIONARY_SUBSET.entries.find((e) => e.word === "green roof");
const roofSenses = cs.flattenSenses(roofEntries);
const ids = fb.wiktionarySenseIds(roofSource);
check("9 source definitions are verbatim and unchanged (definition === the source gloss)", roofSenses.every((s, i) => s.definition === roofSource.senses[i].glosses.join(" — ")), JSON.stringify(roofSenses.map((s) => s.definition.slice(0, 30))));
check("9 exact sense ids are the derived source ids; short glosses did not change them", roofSenses.every((s, i) => s.id === ids.get(roofSource.senses[i])) && roofSenses.every((s) => /^wikt:green-roof:noun:[0-9a-f]{8}$/.test(s.id)));
check("9 each fallback sense keeps its Wiktionary provenance next to the short gloss", roofSenses.every((s) => s.shortGloss && s.source?.provider === "wiktionary" && s.source.entry === "green roof" && s.source.license === "CC BY-SA 4.0"));
check("9 the short gloss is a separate field and is not the source text", roofSenses.every((s) => s.shortGloss !== s.definition && s.shortGloss.length < s.definition.length && s.definition.length > 0));
check("9 short glosses keep the senses distinct (three different glosses)", new Set(roofSenses.map((s) => s.shortGloss)).size === 3);
// Live-gap glosses are keyed by the deterministic id of a WiktAPI sense (not a subset entry): exactly these are approved
// (f577694). Any other key that is not a current subset sense id is still stale and fails.
const APPROVED_LIVE_GAP_GLOSS_IDS = new Set(["wikt:availability:noun:a61ddbe8", "wikt:efficiently:adv:7c9d7cef", "wikt:independently:adv:0506322a"]);
const allIds = new Set([...WIKTIONARY_SUBSET.entries.flatMap((e) => [...fb.wiktionarySenseIds(e).values()]), ...APPROVED_LIVE_GAP_GLOSS_IDS]);
check("9 the approved live-gap gloss ids each have a curated gloss, and the densely negative control has none", [...APPROVED_LIVE_GAP_GLOSS_IDS].every((id) => id in WIKTIONARY_SHORT_GLOSSES) && !("wikt:densely:adv:cd8e1d47" in WIKTIONARY_SHORT_GLOSSES));
check("9 no stale short-gloss key: every authored gloss belongs to a current source sense id", Object.keys(WIKTIONARY_SHORT_GLOSSES).every((id) => allIds.has(id)), Object.keys(WIKTIONARY_SHORT_GLOSSES).filter((id) => !allIds.has(id)).join());
const g = ses.readingGloss(roofSenses[0]);
check("9 Reading shows the controlled short gloss (capitalised), marked controlled", g.controlled && g.text === "A roof covered with plants", JSON.stringify(g));
check("9 a sense with no short gloss shows its verbatim source definition (never trimmed or rewritten)", (() => { const s = { id: "wikt:test:noun:00000000", definition: "A long verbatim source gloss: with a colon, kept whole.", source: { provider: "wiktionary" } }; return ses.readingGloss(s).text === s.definition && !ses.readingGloss(s).controlled; })());
const mwTake = cs.flattenSenses((await mw.lookupDictionaryForm("take place")).entries)[0];
check("9 MW is unchanged: no shortGloss field, and its own short definition is shown as before", !("shortGloss" in mwTake) && ses.readingGloss(mwTake).text === ses.shortDefinition(mwTake.definition) && ses.readingGloss(mwTake).text === "To happen" && !ses.readingGloss(mwTake).controlled);
check("9 an existing controlled Practice gloss is reused for the same exact MW sense", ses.readingGloss({ id: "mw:pollution:noun:1", definition: "x" }).text === "Harmful contamination of the environment");
check("9 Practice reuses the same short gloss for the same exact fallback sense (learnerGloss), the saved definition stays full", ses.learnerGloss(roofSenses[0].id, roofSenses[0].definition) === "a roof covered with plants" && roofSenses[0].definition.startsWith("A roof of a house"));

// ---- 10. context and examples ------------------------------------------------------------------------------------------------------------
// Amended policy: an example demonstrates the exact sense, so a short or controlled gloss no longer suppresses it. The
// gate is exampleForEncounter alone (sentence duplication and encountered-form compatibility stay).
check("10 a controlled short gloss does NOT suppress a compatible exact-sense example", ses.readingGloss(roofSenses[0]).controlled && fit.exampleForEncounter({ lemma: "roof", example: "A green roof cools the building." }, "roof", "Other sentence.") === "A green roof cools the building.");
check("10 the fallback subset senses carry no example, so none is shown (nothing generated)", roofSenses.every((s) => !s.example));
check("10 exampleHelps is gone: display depends on exampleForEncounter only", typeof ses.exampleHelps === "undefined");
const panel = readFileSync(resolve(ROOT, "src/components/prototype/reading-panel.tsx"), "utf8");
check("10 ReadingExample is gated by exampleForEncounter, labelled Example, not Another example", panel.includes("exampleForEncounter(sense, selection.surface, selection.sentence)") && panel.includes(">Example</p>") && !panel.includes("Another example") && !panel.includes("exampleHelps"));
check("10 the panel no longer repeats the Reading sentence (no 'In this reading', no highlighted sentence)", !panel.includes("In this reading") && !panel.includes("HighlightedSentence"));

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures > 0 ? 1 : 0);
