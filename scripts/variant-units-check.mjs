// Variant / canonical discovery (target layer).
//
//   node scripts/variant-units-check.mjs        (npm run test:variants)
//
// Invariant: normalization may connect an encountered surface to a canonical dictionary identity, but must not invent
// a lexical unit or sense the source does not state. Merriam-Webster's own spelling variants (`vrs`) ARE such a
// statement: "per cent" is listed under "percent", "colour scheme" under "color scheme". Before this rule discovery
// read only headwords, run-ons and `meta.stems` (a mere mention), so "per cent" never formed a unit and the
// clicked piece "cent" was explained as money.
//
// Offline, real captured Merriam-Webster data. Sentences are the Reading's own where one exists.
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
const { discoverLexicalUnits } = await import(href("src/lib/dictionary/lexical-units.ts"));
const { promotableUnit, promotedTarget } = await import(href("src/lib/reading/unit-promotion.ts"));
const { lookupIntent } = await import(href("src/lib/reading/lookup-intent.ts"));
const ses = await import(href("src/lib/reading/session.ts"));

let pass = 0, fail = 0;
const check = (name, ok, detail = "") => { if (ok) pass++; else { fail++; console.log(`FAIL  ${name} ${detail}`); } };

const units = async (sentence, word) => {
  const words = cs.sentenceWords(sentence).map((w) => w.toLowerCase());
  const index = words.indexOf(word);
  return { index, units: await discoverLexicalUnits(sentence, index) };
};

// ---- 1. the evidence: MW states the variant ---------------------------------------------------------------------------
const evidence = await mw.lookupUnitEvidence("cent");
check("MW evidence: `per cent` is a listed variant of the headword `percent`", evidence.variants["per cent"] === "percent", JSON.stringify(evidence.variants));
check("MW evidence: it is no longer a mere mention", !evidence.mentioned.includes("per cent"));
check("MW evidence: the headword's definitions travel with it", (evidence.definitions["percent"]?.glosses ?? []).length > 0);

// ---- 2. a spelling variant of a SINGLE-word headword: the intended target forms ----------------------------------------------
const sentence = "Singapore, London and Stockholm are among the cities that have tried it, and studies of these schemes found that traffic in the charged areas fell by roughly 6 to 22 per cent.";
for (const word of ["cent", "per"]) {
  const { index, units: found } = await units(sentence, word);
  const unit = found.find((u) => u.surface === "per cent");
  check(`click \`${word}\`: \`per cent\` is a DEFINED unit with canonical \`percent\` and the surface as written`, unit?.tier === "defined" && unit.canonical === "percent" && unit.surface === "per cent" && unit.source === "merriam-webster", JSON.stringify(found));
  check(`click \`${word}\`: it is promoted (the words are one word, not independent)`, unit?.role === "primary" && unit.basis === "spelling-variant" && promotableUnit(found, index)?.canonical === "percent", JSON.stringify(unit));
}
{
  const { index, units: found } = await units(sentence, "cent");
  const click = lookupIntent(sentence, index, index);
  const target = promotedTarget({ sentence, wordIndex: index }, promotableUnit(found, index));
  check("the target keeps the encountered surface and the canonical identity apart", target.surface === "per cent" && target.canonical === "percent", JSON.stringify(target));
  const entries = (await mw.lookupDictionaryForm("percent")).entries;
  const outcome = cs.resolveContextSenseOutcome({ surface: "percent", sentence, wordIndex: target.wordIndex, entries });
  const candidates = outcome.status === "resolved" ? [outcome.primary, ...outcome.alternatives] : outcome.candidates;
  check("the sense lookup is `percent`'s own senses, never the money sense of `cent`", candidates.length >= 1 && candidates.every((s) => s.lemma === "percent") && !candidates.some((s) => s.id === "mw:cent:noun:1"), JSON.stringify(candidates.map((s) => s.id)));
  const saved = ses.savedItemFor(ses.sessionMeaningFor(target, candidates[0], candidates.slice(1), undefined, "learner-selected"), "2026-01-01T00:00:00.000Z");
  check("save: exact sense of `percent`, encountered form `per cent` kept (target identity inherited)", saved.id.startsWith("mw:percent:") && saved.word === "percent" && saved.sourceWord === "per cent" && saved.senseOrigin === "learner-selected", JSON.stringify(saved));
  check("the plain click on `cent` alone is NOT what the learner is shown (no standalone money sense)", click !== null && promotableUnit(found, index) !== undefined);
}

// ---- 3. a spelling variant of a MULTI-word headword: the same unit, decided by the ordinary rules ----------------------------
{
  const s = "She chose a colour scheme for the room.";
  const { index, units: list } = await units(s, "scheme");
  const unit = list.find((u) => u.surface === "colour scheme");
  check("`colour scheme` is found as MW's variant of the defined headword `color scheme` (canonical = the headword)", unit?.tier === "defined" && unit.canonical === "color scheme", JSON.stringify(list));
  check("a multi-word headword is NOT blindly promoted: the ordinary role rules decide (basis is not `spelling-variant`)", unit && unit.basis !== "spelling-variant" && !unit.spellingVariant, JSON.stringify(unit));
  check("the spelling does not change the decision the US spelling would get (same unit, same rules)", unit?.role === (await units("She chose a color scheme for the room.", "scheme")).units.find((u) => u.surface === "color scheme")?.role);
  void index;
}

// ---- 4. negative controls: nothing is invented ---------------------------------------------------------------------------------
{
  // A phrase MW only MENTIONS stays a mention: the variant rule reads MW's explicit variant list, nothing else.
  const strike = "One unplanned test of the second half of that idea took place in Los Angeles in 2003, when transit workers went on strike and buses and trains stopped running.";
  const { units: list } = await units(strike, "strike");
  const mention = list.find((u) => u.surface === "went on strike");
  check("a phrase MW only MENTIONS (a stem, no definition and no variant statement) stays weak evidence: never defined, never promoted", mention?.tier === "mentioned" && mention.role === "secondary" && mention.basis === "weak-evidence", JSON.stringify(list));
}
{
  // The headword itself and an ordinary compound are untouched by the variant rule.
  const heat = "It can also raise demand for air conditioning and place additional pressure on electricity networks.";
  const { units: list } = await units(heat, "conditioning");
  const ac = list.find((u) => u.surface === "air conditioning");
  check("regression: `air conditioning` is still promoted by the ordinary rule, not the variant rule", ac?.role === "primary" && ac.basis !== "spelling-variant" && !ac.spellingVariant, JSON.stringify(ac));
}
{
  // Words that merely sit next to a variant-bearing word do not form a unit.
  const roads = "Delays on the city's highways rose by almost half.";
  const { units: list } = await units(roads, "highways");
  check("no variant unit is invented around an ordinary clicked word", !list.some((u) => u.spellingVariant), JSON.stringify(list));
}
// ---- 5. hyphen / space collision: a spaced unit that is ALSO a hyphenated compound keeps its own senses ----------------------------
// MW defines the phrasal verb "catch up" under "catch" and the noun "catch-up" as its own headword. Hyphen and space are one
// headword key, so the spaced lookup used to return ONLY the compound (40 of 40 such captured phrasal verbs), losing the
// unit's senses and leaving a sole wrong candidate that resolved confidently.
for (const [unit, compound, parent, sense] of [["catch up", "catch-up", "catch", /could have done earlier|join someone/i], ["wrap up", "wrap-up", "wrap", /finish|end|conclude|complete/i], ["set aside", "set-aside", "set", /save|keep|reserve|ignore|put/i]]) {
  const r = await mw.lookupDictionaryForm(unit);
  const entries = "entries" in r ? r.entries : [];
  const phrasal = entries.find((e) => e.definedRunOn?.phrasalVerb);
  const noun = entries.find((e) => e.word.toLowerCase() === compound);
  check(`${unit}: the phrasal verb's own senses are returned`, Boolean(phrasal) && phrasal.meanings.length > 0, JSON.stringify(entries.map((e) => e.word)));
  check(`${unit}: the hyphenated compound ${compound} is still a candidate (MW states both)`, Boolean(noun));
  check(`${unit}: the unit's senses come first`, entries[0]?.definedRunOn?.phrasalVerb === true);
  const flat = cs.flattenSenses(entries);
  check(`${unit}: phrasal senses keep their ids on the parent ${parent}, the compound keeps its own`, flat.some((x) => x.id.startsWith(`mw:${parent}:verb:`)) && flat.some((x) => x.id.startsWith(`mw:${compound}:`)), JSON.stringify(flat.map((x) => x.id).slice(0, 12)));
  check(`${unit}: a sense a reader needs is reachable`, flat.some((x) => sense.test(x.definition)), JSON.stringify(flat.map((x) => x.definition.slice(0, 40)).slice(0, 8)));
}
{
  const r = await mw.lookupDictionaryForm("point out");
  check("negative control: a unit with no hyphenated compound is unchanged (phrasal senses only)", "entries" in r && r.entries.every((e) => !e.word.includes("-")) && r.entries.some((e) => e.definedRunOn?.phrasalVerb), JSON.stringify("entries" in r && r.entries.map((e) => e.word)));
  const a = await mw.lookupDictionaryForm("air conditioning");
  check("negative control: a spaced headword is unchanged", "entries" in a && a.entries.length >= 1 && a.entries.every((e) => !e.definedRunOn?.phrasalVerb), JSON.stringify("entries" in a && a.entries.map((e) => e.word)));
}

check("no capture was missing", missing.size === 0, [...missing].join(", "));

console.log(`\nvariants: ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
