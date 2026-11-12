// Target-confidence capability boundary (target layer).
//
//   node scripts/target-boundary-check.mjs        (npm run test:boundary)
//
// The boundary is a RUNTIME CAPABILITY LIMIT, not a claim that any unit is invalid. MW proves a unit exists; it does not
// prove THIS sentence instantiates it, and for a unit ending in a preposition the same words in the same order are also
// ordinary verb + prepositional phrase. MW carries no syntactic frame and its examples are too sparse to match one
// (audit 2026-11-12), so Wordly never claims such a candidate as the primary target: the clicked word stays primary and
// the unit is OFFERED ("Also here"). The same principle applies to an explicit selection and to the resolver.
//
// Offline, real captured Merriam-Webster data, the Reading's own sentences.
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
const missing = new Set();
globalThis.fetch = async (url) => {
  const key = decodeURIComponent(String(url).split("/json/")[1].split("?")[0]).toLowerCase();
  if (!(key in base)) { missing.add(key); return new Response("[]", { status: 200 }); }
  return new Response(JSON.stringify(base[key]), { status: 200 });
};

const href = (path) => pathToFileURL(resolve(ROOT, path)).href;
const mw = await import(href("src/lib/dictionary/mw.ts"));
const cs = await import(href("src/lib/reading/context-sense.ts"));
const role = await import(href("src/lib/reading/unit-role.ts"));
const { discoverLexicalUnits } = await import(href("src/lib/dictionary/lexical-units.ts"));
const { promotableUnit } = await import(href("src/lib/reading/unit-promotion.ts"));
const { phraseSuggestions } = await import(href("src/lib/reading/phrase-assist.ts"));

let pass = 0, fail = 0;
const check = (name, ok, detail = "") => { if (ok) pass++; else { fail++; console.log(`FAIL  ${name} ${detail}`); } };
const lf = (path) => readFileSync(resolve(ROOT, path), "utf8").split("\r\n").join("\n");

// ---- 1. the class and its single application point -----------------------------------------------------------------------
const und = (surface, canonical) => role.instantiationUndecidable({ surface, canonical });
check("a unit ending in a preposition is in the class (in, on, to, for, by, of, from)", ["live in", "grow on", "lead to", "look for", "hard by", "a matter of", "far from"].every((u) => und(u)));
check("particle-final and other units are NOT in the class (the boundary is not widened beyond the audit)", ["point out", "build up", "take place", "rather than", "air conditioning", "taken place", "per cent"].every((u) => !und(u)));
check("the canonical form counts as well as the surface (an inflected surface cannot escape it)", und("grew on", "grow on") && und("led to", "lead to") && !und("took place", "take place"));
{
  const primary = { role: "primary", basis: "phrasal-verb" };
  check("withinCapability demotes a would-be promotion in the class", JSON.stringify(role.withinCapability({ surface: "lead to" }, primary)) === JSON.stringify({ role: "secondary", basis: "instantiation-undecidable" }));
  check("withinCapability leaves a promotion outside the class alone", role.withinCapability({ surface: "point out" }, primary).role === "primary");
  check("withinCapability keeps the basis of a unit that was already secondary (the earlier rules' reasons stay visible)", role.withinCapability({ surface: "far from" }, { role: "secondary", basis: "literal-use-attested" }).basis === "literal-use-attested");
  check("a spelling variant is orthographic identity, exempt from the boundary", role.withinCapability({ surface: "per cent", canonical: "percent" }, { role: "primary", basis: "spelling-variant" }).role === "primary");
}

// ---- 2. single click: the clicked word stays primary, the unit is discovered and offered ---------------------------------------
const words = (s) => cs.sentenceWords(s).map((w) => w.toLowerCase());
const click = async (sentence, word) => {
  const index = words(sentence).indexOf(word);
  const units = await discoverLexicalUnits(sentence, index);
  return { index, units, promoted: promotableUnit(units, index), offers: phraseSuggestions(sentence, units.filter((u) => u.role !== "primary")).filter((o) => o.span[0] <= index && index <= o.span[1]) };
};
const SENTENCES = {
  lead: "The two cities show that the same tool can lead to opposite results, depending on what it pays for.",
  look: "Charges also tempt people to look for ways round them.",
  grew: "In Gothenburg, traffic grew on the roads that circled the charged zone, and in Singapore, more vehicles than before entered just outside the charging hours.",
  live: "If wealthier households live in the suburbs and drive into the centre, they pay most of the charge, and the scheme can work in favour of poorer residents.",
  point: "Critics, however, point out that such charges may disproportionately affect lower-income workers.",
  place: "One unplanned test of the second half of that idea took place in Los Angeles in 2003, when transit workers went on strike and buses and trains stopped running.",
};
for (const [word, key, unit] of [["lead", "lead", "lead to"], ["look", "look", "look for"], ["grew", "grew", "grow on"], ["live", "live", "live in"]]) {
  const r = await click(SENTENCES[key], word);
  const found = r.units.find((u) => u.tier === "defined" && u.canonical === unit);
  check(`click \`${word}\`: the unit \`${unit}\` is still DISCOVERED`, Boolean(found), JSON.stringify(r.units.map((u) => u.canonical)));
  check(`click \`${word}\`: it is NOT promoted (the clicked word stays primary)`, r.promoted === undefined && found?.role === "secondary" && found.basis === "instantiation-undecidable", JSON.stringify(found));
  check(`click \`${word}\`: it is OFFERED as \`Also here\` (reachable)`, r.offers.some((o) => o.canonical === unit), JSON.stringify(r.offers));
}
for (const [word, key, unit] of [["point", "point", "point out"], ["took", "place", "take place"]]) {
  const r = await click(SENTENCES[key], word);
  check(`click \`${word}\`: \`${unit}\` outside the class is still promoted (verified automatic behaviour preserved)`, r.promoted?.canonical === unit && r.promoted.role === "primary", JSON.stringify(r.promoted));
}

// ---- 3. the resolver: adjacency of a preposition is not instantiation ------------------------------------------------------------
const resolve1 = async (sentence, word) => {
  const r = await mw.lookupDictionaryForm(word);
  return cs.resolveContextSenseOutcome({ surface: word, sentence, wordIndex: words(sentence).indexOf(word), entries: r.entries });
};
for (const [word, key] of [["grew", "grew"], ["lead", "lead"], ["live", "live"]]) {
  const o = await resolve1(SENTENCES[key], word);
  const chosen = o.status === "resolved" ? o.primary : null;
  check(`resolver \`${word}\`: never resolves a preposition-final PHRASE sense on adjacency alone (no \`Meaning here\` for the larger unit)`, !(chosen && chosen.phrase && role.instantiationUndecidable({ surface: chosen.phrase })), JSON.stringify(chosen && [chosen.id, chosen.phrase]));
}
{
  const o = await resolve1(SENTENCES.grew, "grew");
  const ids = (o.status === "resolved" ? [o.primary, ...o.alternatives] : o.candidates).map((s) => s.id);
  check("resolver `grew`: the phrasal sense stays a CANDIDATE (reachable), it is only not resolved", ids.includes("mw:grow:verb:14"), JSON.stringify(ids.slice(0, 5)));
}

// ---- 4. explicit selection: surface intent, the unit is a candidate ---------------------------------------------------------------
const session = lf("src/components/prototype/reading-session.tsx");
const panel = lf("src/components/prototype/reading-panel.tsx");
check("selection: a matching unit in the class does not take the selection's identity and is not looked up as the unit", /undecidedUnit = explicitSpan && exactSpanUnit && !exactSpanUnit\.spellingVariant && instantiationUndecidable\(exactSpanUnit\)/.test(session) && /const exactUnit = undecidedUnit \? undefined : exactSpanUnit;/.test(session) && /useContextualSense\(curatedWord \|\| undecidedUnit \|\| holdForUnits \? null : lookupSelection\)/.test(session));
check("selection: the decision is its own (by the unit's class), not the click's role", !/exactSpanUnit\?\.basis/.test(session));
check("selection: the declined unit is offered by its dictionary form, never converted", /declinedOffer/.test(session) && /offer\.canonical !== offer\.text/.test(session) && /: declinedOffer;/.test(session));
check("selection: a curated phrase or an already chosen unit keeps its path (explicit span means no canonical, no source, no phrase id)", /explicitSpan = Boolean\(target && isSpan && !target\.canonical && !target\.source && !target\.phraseId\)/.test(session));
check("selection: the unit evidence is in before a plain span is looked up (no flash of the unit's meaning)", /holdForUnits = explicitSpan && units\.loading/.test(session));
check("selection: the panel says Wordly cannot tell, it does not claim the dictionary has no entry", panel.includes("Wordly can’t tell whether") && panel.includes("is one dictionary expression in this sentence"));
check("a unit the learner DELIBERATELY opens from an offer always carries its canonical form, so it is not mistaken for a raw selection (and the boundary cannot loop)", /canonical: suggestion.canonical,/.test(session) && !/suggestion.canonical !== intent.surface/.test(session));
check("no save exception exists: Add saves whatever target the path produced, with the same provenance model", !/instantiationUndecidable|undecidedUnit/.test(lf("src/lib/reading/session.ts")));

// ---- 5. a unit the learner deliberately OPENS is never claimed (a learner action cannot raise confidence) -------------------------
{
  const { outcomeForTarget } = await import(href("src/lib/reading/target-claim.ts"));
  const sentence = SENTENCES.grew;
  const opened = await mw.lookupDictionaryForm("grow on");
  const raw = cs.resolveContextSenseOutcome({ surface: "grow on", sentence, wordIndex: words(sentence).indexOf("grew"), entries: opened.entries });
  const shownFor = (target, outcome) => outcomeForTarget({ span: [0, 1], ...target }, outcome);
  check("(precondition) the resolver alone WOULD resolve the opened false unit by its sole candidate", raw.status === "resolved", raw.status);
  const shown = shownFor({ surface: "grew on", canonical: "grow on" }, raw);
  check("an opened unit in the class is shown as a chooser, never as `Meaning here` (even a sole candidate)", shown.status === "uncertain" && shown.candidates[0].id === raw.primary.id && shown.candidates.length === 1 + raw.alternatives.length, shown.status);
  check("the opened unit's sense stays REACHABLE (nothing is discarded)", shown.candidates.some((c) => c.id === raw.primary.id));
  check("a unit outside the class keeps its outcome (verified automatic behaviour preserved)", shownFor({ surface: "taken place", canonical: "take place" }, raw) === raw);
  check("a single word, a curated phrase and a fallback-source unit are untouched", outcomeForTarget({ span: [3, 3], surface: "grew", canonical: "grow on" }, raw) === raw && outcomeForTarget({ span: [0, 1], surface: "grew on", canonical: "grow on", phraseId: "x" }, raw) === raw && outcomeForTarget({ span: [0, 1], surface: "grew on", canonical: "grow on", source: "wiktionary" }, raw) === raw);
  check("an already uncertain outcome and a missing outcome pass through", shownFor({ surface: "grew on", canonical: "grow on" }, shown) === shown && shownFor({ surface: "grew on", canonical: "grow on" }, null) === null);
  check("a raw selection (no canonical) is not an opened unit: the selection path decides", outcomeForTarget({ span: [0, 1], surface: "grew on" }, raw) === raw);
  const sessionSrc = lf("src/components/prototype/reading-session.tsx");
  check("the session applies it to every consumer of the lookup outcome (unit, chooser candidates, idiom)", /outcomeForTarget\(target, lookup\.outcome(, \{ unclaimedSelection(, explicitSelection)? \})?\)/.test(sessionSrc) && !/lookup\.outcome\.(primary|candidates|alternatives)/.test(sessionSrc) && /outcome\?\.status === "uncertain" \? outcome\.candidates/.test(sessionSrc));
}

check("no capture was missing", missing.size === 0, [...missing].join(", "));
console.log(`\nboundary: ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
