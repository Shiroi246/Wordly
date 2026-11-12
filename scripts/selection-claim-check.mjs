// Explicit selection establishes the requested SURFACE, not lexical-unit identity (selection layer).
//
//   node scripts/selection-claim-check.mjs        (npm run test:selection-claim)
//
// An exact-span dictionary entry proves this lexical interpretation EXISTS; it does not prove this sentence instantiates it,
// and the learner's act of selecting adds no confidence. A selection is claimed (a context-resolved sense) only when
// independent evidence supports the exact-span unit: the unit is primary for a click on at least one of its own words
// (discoverSelectionUnits -> selectionSupported). Otherwise the exact unit stays directly reachable as a chooser, even with a
// single candidate; the learner's pick is learner-selected, and saving keeps the exact sense id and that provenance.
//
// Offline, real captured Merriam-Webster / Wiktionary-fallback data, the Reading's own sentences. No function-word rule, no
// phrase list: the same code path decides every case below. The sealed holdout is not used here.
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
const fb = await import(href("src/lib/dictionary/fallback-wiktionary.ts"));
const cs = await import(href("src/lib/reading/context-sense.ts"));
const ses = await import(href("src/lib/reading/session.ts"));
const claim = await import(href("src/lib/reading/target-claim.ts"));
const { instantiationUndecidable } = await import(href("src/lib/reading/unit-role.ts"));
const { discoverLexicalUnits, discoverSelectionUnits } = await import(href("src/lib/dictionary/lexical-units.ts"));
const { promotableUnit } = await import(href("src/lib/reading/unit-promotion.ts"));
const { lookupIntent } = await import(href("src/lib/reading/lookup-intent.ts"));

process.on("exit", () => { if (missing.size) console.log("MISSING:", [...missing].join("|")); });
let pass = 0, fail = 0;
const check = (name, ok, detail = "") => { if (ok) pass++; else { fail++; console.log(`FAIL  ${name} ${detail}`); } };

/** What reading-session.tsx does for an explicit selection of the words [first, last] (mirrors its target / lookup / outcome path). */
async function select(sentence, first, last) {
  const intent = lookupIntent(sentence, first, last);
  const target = { ...intent, sentence, wordIndex: intent.span[0] };
  const units = await discoverSelectionUnits(sentence, first, last);
  const exactSpanUnit = units.find((u) => u.tier === "defined" && u.span[0] === first && u.span[1] === last);
  const explicit = !target.canonical && !target.source && !target.phraseId;
  const undecided = explicit && exactSpanUnit && !exactSpanUnit.spellingVariant && instantiationUndecidable(exactSpanUnit) ? exactSpanUnit : undefined;
  const exactUnit = undecided ? undefined : exactSpanUnit;
  const unclaimedSelection = explicit && !claim.selectionClaimable(exactUnit);
  const query = exactUnit && (exactUnit.canonical !== target.surface || exactUnit.source === "wiktionary") ? exactUnit.canonical : target.surface;
  let entries = [];
  if (!undecided) {
    if (exactUnit?.source === "wiktionary") entries = await fb.lookupFallbackEntries(query);
    else { const r = await mw.lookupDictionaryForm(query); if ("entries" in r) entries = r.entries; }
  }
  const raw = entries.length ? cs.resolveContextSenseOutcome({ surface: query, sentence, wordIndex: first, entries }) : null;
  const outcome = claim.outcomeForTarget(target, raw, { unclaimedSelection, explicitSelection: explicit });
  const candidates = !outcome ? [] : outcome.status === "resolved" ? [outcome.primary, ...outcome.alternatives] : outcome.candidates;
  return { target, units, exactUnit, undecided, unclaimedSelection, raw, outcome, candidates };
}

// The nine legitimate selections the audit expected to lose automatic confidence, in the Reading's own sentences.
// `intended` is the sense this sentence uses, where the dictionary's inventory has one; null where it does not (reported, not hidden).
const LEGIT = [
  ["at home", 12, "Reliable bus and rail networks can encourage commuters to leave their cars at home.", null],
  ["for example", 2, "Congestion charges, for example, require drivers to pay when entering busy parts of a city.", "mw:for-example:phrase:1"],
  ["green space", 4, "In neighbourhoods with limited green space or poorly designed housing, the effects may be even more severe.", "wikt:greenspace:noun:97d57be0"],
  ["green roofs", 0, "Green roofs may also help cool buildings and provide additional environmental benefits where ground-level space is limited.", "wikt:green-roof:noun:06abaea0"],
  ["artificial intelligence", 1, "Generative artificial intelligence has quickly become part of student life.", "mw:artificial-intelligence:noun:2"],
  ["not necessarily", 7, "However, completing a task more efficiently does not necessarily mean that more learning has taken place.", "mw:not-necessarily:phrase:1"],
  ["something else", 17, "For this reason, many researchers argue that cities should reduce how much people drive and give them something else to use.", null],
  ["los angeles", 13, "One unplanned test of the second half of that idea took place in Los Angeles in 2003, when transit workers went on strike and buses and trains stopped running.", "mw:los-angeles::1"],
  ["at first", 7, "Support for new charges is often low at first, but it tends to grow when people understand the purpose and see the money spent on transport.", "mw:at-first:phrase:1"],
];
const slug = (text) => text.replace(/ /g, "-");

for (const [text, first, sentence, intended] of LEGIT) {
  const last = first + text.split(" ").length - 1;
  const s = await select(sentence, first, last);
  const own = (id) => id.includes(slug(s.exactUnit?.canonical ?? "")) || id.includes(slug(text).replace(/s$/, ""));
  check(`${text}: (1) the exact unit is discovered`, Boolean(s.exactUnit) && s.exactUnit.span[0] === first && s.exactUnit.span[1] === last, JSON.stringify(s.units.map((u) => u.canonical)));
  check(`${text}: (2) ${intended ? "its correct exact sense stays available" : "the dictionary's own senses of the unit stay available (the inventory has no sense for this use; the learner is not told otherwise)"}`, s.candidates.length > 0 && (intended === null || s.candidates.some((c) => c.id === intended)), s.candidates.map((c) => c.id).join());
  check(`${text}: (3) no unrelated target replaces it (selected surface kept; every candidate belongs to the unit)`, s.target.surface === text && s.candidates.every((c) => own(c.id)), s.candidates.map((c) => c.id).join());
  check(`${text}: (4) it is not claimed: no confident sense, no \`Meaning here\`, before the learner chooses`, s.unclaimedSelection && s.outcome?.status === "uncertain", s.outcome?.status);
  const sense = s.candidates.find((c) => c.id === intended) ?? s.candidates[0];
  const others = s.candidates.filter((c) => c.id !== sense.id);
  const meaning = ses.sessionMeaningFor(s.target, sense, others, undefined, "learner-selected");
  const saved = ses.savedItemFor(meaning, "2026-01-01T00:00:00.000Z");
  check(`${text}: (5) the learner's choice is learner-selected`, meaning.origin === "learner-selected" || saved.senseOrigin === "learner-selected");
  check(`${text}: (6) saving keeps the exact sense id, the selected surface and learner-selected provenance`, saved.id === sense.id && saved.senseOrigin === "learner-selected" && saved.sourceWord.toLowerCase() === text && saved.example === sentence, JSON.stringify(saved));
}

// Compositional spans that exactly match a dictionary entry or unit. They are examples of the CLASS (nothing here is encoded):
// the same code decides them. Expected: no confident claim, the selected surface preserved, the entry inspectable, learner-selected.
const COMPOSITIONAL = [
  ["the new", 4, "After a few years the new lanes are full again, and the city has more roads, more cars and much the same delays."],
  ["in one", 6, "A new park may improve conditions in one area while residents elsewhere remain exposed to high temperatures."],
  ["for short", 10, "Dedicated cycle lanes and pedestrian-friendly streets can provide affordable alternatives for short journeys."],
  ["the most", 7, "Charging drivers to enter busy areas is the most discussed way of cutting car use."],
  ["of a", 12, "Congestion charges, for example, require drivers to pay when entering busy parts of a city."],
  ["on air", 12, "Urban planners are therefore exploring ways to reduce heat without relying only on air conditioning."],
  ["as many", 10, "However, adding greenery is not simply a matter of planting as many trees as possible."],
  // the span is looked up as written (no discovered unit), the same exact-text-match class
  ["not only", 2, "Heavy traffic not only increases journey times but also contributes to air pollution and reduces the quality of life in urban areas."],
  ["the only", 10, "However, charging seems to work best when it is not the only change."],
  ["the long-term", 0, "The long-term challenge is therefore not simply to build more roads, but to create an integrated transport system that allows people to move around cities efficiently."],
];
for (const [text, first, sentence] of COMPOSITIONAL) {
  const last = first + text.split(" ").length - 1;
  const s = await select(sentence, first, last);
  check(`${text}: not claimed; no automatic exact sense`, s.unclaimedSelection && s.outcome?.status !== "resolved", s.outcome?.status);
  check(`${text}: the selected surface is preserved and the matching dictionary entry stays inspectable`, s.target.surface === text && s.candidates.length > 0, s.candidates.length);
  const meaning = ses.sessionMeaningFor(s.target, s.candidates[0], s.candidates.slice(1), undefined, "learner-selected");
  check(`${text}: choosing it is learner-selected and the exact id is kept`, ses.savedItemFor(meaning, "x").senseOrigin === "learner-selected" && ses.savedItemFor(meaning, "x").id === s.candidates[0].id);
}

// Independently supported selections keep the normal path (and a spelling variant is exempt: one word written with a space).
for (const [text, first, sentence, id] of [
  ["air conditioning", 6, "It can also raise demand for air conditioning and place additional pressure on electricity systems.", "mw:air-conditioning:noun:1"],
  ["took place", 10, "One unplanned test of the second half of that idea took place in Los Angeles in 2003, when transit workers went on strike and buses and trains stopped running.", "mw:take-place:phrase:1"],
  ["taken place", 14, "However, completing a task more efficiently does not necessarily mean that more learning has taken place.", "mw:take-place:phrase:1"],
]) {
  const s = await select(sentence, first, first + 1);
  check(`${text}: independently supported (primary for a click on one of its words) keeps the normal supported path`, !s.unclaimedSelection && s.exactUnit?.selectionSupported === true && s.outcome?.status === "resolved" && s.outcome.primary.id === id, `${s.exactUnit?.selectionSupported} ${s.outcome?.status}`);
}
{
  const s = await select("Singapore, London and Stockholm are among the cities that have tried it, and studies of these schemes found that traffic in the charged areas fell by roughly 6 to 22 per cent.", 28, 29);
  check("per cent: a spelling variant is exempt (one word written with a space), so it is not withheld by this rule", s.exactUnit?.spellingVariant === true && !s.unclaimedSelection);
}

// The evidence is the unit's own click-role, never the learner's action, and never the span's words.
check("selectionSupported exists only on the exact-span unit and is computed per constituent click", await (async () => {
  const sentence = "However, completing a task more efficiently does not necessarily mean that more learning has taken place.";
  const units = await discoverSelectionUnits(sentence, 7, 8);
  const flagged = units.filter((u) => "selectionSupported" in u);
  const exact = units.filter((u) => u.span[0] === 7 && u.span[1] === 8 && u.tier === "defined");
  return flagged.length === exact.length && flagged.every((u) => u.span[0] === 7 && u.span[1] === 8);
})());
check("an unflagged exact unit (no discovery evidence) is never claimable", !claim.selectionClaimable({}) && !claim.selectionClaimable(undefined) && !claim.selectionClaimable({ selectionSupported: false }) && claim.selectionClaimable({ selectionSupported: true }));

// Clicks are untouched: the rule is for explicit selection only.
{
  const sentence = "However, completing a task more efficiently does not necessarily mean that more learning has taken place.";
  const units = await discoverLexicalUnits(sentence, 8);
  check("a plain click is decided exactly as before (no selectionSupported flag appears on click discovery)", units.every((u) => !("selectionSupported" in u)));
  check("a click promotion is not changed by the selection rule", promotableUnit(units, 8) === undefined || promotableUnit(units, 8).role === "primary");
  check("outcomeForTarget leaves a click and a curated/promoted target alone", claim.outcomeForTarget({ surface: "x", span: [3, 3] }, { status: "uncertain", reason: "weak-sense-evidence", candidates: [] }, { unclaimedSelection: true }).status === "uncertain" && claim.outcomeForTarget({ surface: "taken place", canonical: "take place", span: [14, 15] }, { status: "resolved", primary: { id: "a" }, alternatives: [], evidence: 2 }, { unclaimedSelection: false }).status === "resolved");
}

// TARGET CONFIDENCE DOES NOT CREATE SENSE CONFIDENCE. A SUPPORTED explicit-selection target with one dictionary sense and ZERO positive
// contextual sense evidence stays a chooser (supported target + unresolved sense); the learner's pick is learner-selected and saved exactly.
{
  const sentence = "High temperatures do more than make daily life uncomfortable.";
  const s2 = await select(sentence, 3, 4);
  check("more than: the TARGET stays supported (independent click-role evidence; the target work is not undone)", s2.exactUnit?.selectionSupported === true && !s2.unclaimedSelection);
  check("more than: its only sense, with zero sense evidence, is NOT 'Meaning here' (the chooser shows the one candidate)", s2.raw?.status === "resolved" && s2.raw.evidence <= 0 && s2.outcome?.status === "uncertain" && s2.candidates.length === 1 && s2.candidates[0].id === "mw:more-than:phrase:1", `${s2.raw?.status} ${s2.raw?.evidence} ${s2.outcome?.status}`);
  const meaning = ses.sessionMeaningFor(s2.target, s2.candidates[0], [], undefined, "learner-selected");
  const saved = ses.savedItemFor(meaning, "x");
  check("more than: choosing it saves the exact sense id, the selected surface and learner-selected provenance", saved.id === "mw:more-than:phrase:1" && saved.senseOrigin === "learner-selected" && saved.sourceWord.toLowerCase() === "more than");
  const resolved = { status: "resolved", primary: { id: "p" }, alternatives: [], evidence: 0 };
  const withEvidence = { status: "resolved", primary: { id: "p" }, alternatives: [], evidence: 2 };
  const span = { surface: "a b", span: [3, 4] };
  check("the sole-candidate rule is for explicit selection only: a single-word click, a promoted unit and a selection WITH positive evidence keep their outcome", claim.outcomeForTarget({ surface: "a", span: [3, 3] }, resolved, { explicitSelection: true }) === resolved && claim.outcomeForTarget(span, resolved, { explicitSelection: false }) === resolved && claim.outcomeForTarget(span, resolved, {}) === resolved && claim.outcomeForTarget(span, withEvidence, { explicitSelection: true }) === withEvidence && claim.outcomeForTarget(span, resolved, { explicitSelection: true }).status === "uncertain");
  check("the rule has no word list: it reads the evidence count only", /outcome.evidence <= 0/.test(readFileSync(resolve(ROOT, "src/lib/reading/target-claim.ts"), "utf8")));
}

// A PROMOTED CLICK is not a selection. When the promoted unit's canonical equals its surface, promotedTarget omits `canonical`, so the target
// looks like a raw drag (span > 1, no canonical). Regression found by the holdout rerun: a click on `wear` (unit `wear off`) lost its sense.
// The session therefore excludes promoted clicks (pinned below); the contract of outcomeForTarget for such a target is pinned here.
check("a multi-word target without canonical keeps a resolved outcome unless the SESSION flags it as an unclaimed selection", (() => {
  const resolved = { status: "resolved", primary: { id: "p" }, alternatives: [], evidence: 2 };
  const t = { surface: "wear off", span: [3, 4] };
  return claim.outcomeForTarget(t, resolved, { unclaimedSelection: false }) === resolved && claim.outcomeForTarget(t, resolved, {}) === resolved && claim.outcomeForTarget(t, resolved, { unclaimedSelection: true }).status === "uncertain";
})());

// The session applies it: wired, no learner action upgrades confidence, no rule about words.
const session = readFileSync(resolve(ROOT, "src/components/prototype/reading-session.tsx"), "utf8").split("\r\n").join("\n");
check("the session withholds the claim for an explicit selection without independent support", /const unclaimedSelection = explicitSpan && !promoted && !selectionClaimable\(exactUnit\);/.test(session) && /outcomeForTarget\(target, lookup\.outcome, \{ unclaimedSelection, explicitSelection \}\)/.test(session));
const claimSrc = readFileSync(resolve(ROOT, "src/lib/reading/target-claim.ts"), "utf8").split("\r\n").join("\n");
check("the rule has no word list, no function-word set and no phrase list", !/new Set\(|\.split\(" "\)\.pop|FRAME_WORDS|["'](the|of|in|for|not|at)["']/.test(claimSrc.replace(/\/\*[\s\S]*?\*\//g, "")));
check("no capture was missing", missing.size === 0, [...missing].join(", "));

console.log(`\nselection-claim: ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
