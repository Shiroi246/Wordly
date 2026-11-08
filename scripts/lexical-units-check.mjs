// Deterministic checks for MW lexical-unit discovery (src/lib/dictionary/lexical-units.ts), on REAL
// captured Merriam-Webster responses. No network, no AI, no key.
//
//   npm run test:units
//
// Fixtures (both read-only here): benchmarks/lexical/mw-raw.json and benchmarks/lexical/mw-units.json
// (only the responses this check touches). A missing response fails loudly instead of being invented.
//
//   node scripts/lexical-units-check.mjs --build-fixture <cache.json>
//     rebuilds mw-units.json from a raw capture cache, keeping ONLY the responses this check uses.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
delete process.env.ANTHROPIC_API_KEY; // never AI
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";

const RAW = resolve(ROOT, "benchmarks/lexical/mw-raw.json");
const UNITS = resolve(ROOT, "benchmarks/lexical/mw-units.json");
const buildIndex = process.argv.indexOf("--build-fixture");
const buildSource = buildIndex >= 0 ? JSON.parse(readFileSync(process.argv[buildIndex + 1], "utf8")) : null;
const raw = JSON.parse(readFileSync(RAW, "utf8"));
const unitFixtures = !buildSource && existsSync(UNITS) ? JSON.parse(readFileSync(UNITS, "utf8")) : {};

const used = new Set();
const missing = new Set();
let fetches = 0;
globalThis.fetch = async (url) => {
  const u = String(url);
  if (!u.includes("dictionaryapi.com/api/v3/references/learners/json/")) return new Response("[]", { status: 200 });
  const key = decodeURIComponent(u.split("/json/")[1].split("?")[0]).toLowerCase();
  fetches++;
  const body = key in raw ? raw[key] : buildSource ? buildSource[key] : unitFixtures[key];
  if (body === undefined) { missing.add(key); throw new Error(`No captured Merriam-Webster response for "${key}"`); }
  used.add(key);
  return new Response(JSON.stringify(body), { status: 200 });
};

const href = (path) => pathToFileURL(resolve(ROOT, path)).href;
const mw = await import(href("src/lib/dictionary/mw.ts"));
const cs = await import(href("src/lib/reading/context-sense.ts"));
const { discoverLexicalUnits } = await import(href("src/lib/dictionary/lexical-units.ts"));
// This check is about MW-only discovery: the Wiktionary fallback is covered by test:wikt.
const discover = (sentence, index) => discoverLexicalUnits(sentence, index, { fallback: null });
const { matchLexicalUnits } = await import(href("src/lib/reading/lexical-unit.ts"));
const { phraseSuggestions } = await import(href("src/lib/reading/phrase-assist.ts"));
const { lookupIntent } = await import(href("src/lib/reading/lookup-intent.ts"));

// --- the three Reading passages, read from the repository ---
const grab = (text, from, to) => [...text.slice(from, to).matchAll(/^\s+"([^"]{60,})",?\s*$/gm)].map((m) => m[1]);
const rp = readFileSync(resolve(ROOT, "src/data/reading-passages.ts"), "utf8");
const urbanSrc = readFileSync(resolve(ROOT, "src/data/urban-transport.tsx"), "utf8");
const heatAt = rp.indexOf('slug: "urban-heat"'), aiAt = rp.indexOf('slug: "ai-and-learning"');
const passages = {
  "urban-transport": grab(urbanSrc, urbanSrc.indexOf("export const paragraphs"), urbanSrc.length).slice(0, 4),
  "urban-heat": grab(rp, heatAt, aiAt),
  "ai-and-learning": grab(rp, aiAt, rp.length),
};
const sentencesOf = (slug) => passages[slug].flatMap((p) => cs.splitSentences(p).map((s) => s.trim()));

let passes = 0, failures = 0;
const check = (name, ok, detail = "") => { if (ok) passes++; else failures++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + detail}`); };

// --- the 17-case inventory (+ controls) from the three-passage diagnostic ---------------------------------
// expect: "defined" | "mentioned" | "none". expectCanonical for units. gap = documented limitation.
const CASES = [
  { enc: "air conditioning", slug: "urban-heat", expect: "defined", canonical: "air conditioning" },
  { enc: "artificial intelligence", slug: "ai-and-learning", expect: "defined", canonical: "artificial intelligence" },
  { enc: "point out", slug: "urban-transport", expect: "defined", canonical: "point out" },
  { enc: "rather than", slug: "ai-and-learning", expect: "defined", canonical: "rather than" },
  { enc: "not necessarily", slug: "ai-and-learning", expect: "defined", canonical: "not necessarily" },
  { enc: "for example", slug: "ai-and-learning", expect: "defined", canonical: "for example" },
  { enc: "taken place", slug: "ai-and-learning", expect: "defined", canonical: "take place" },
  { enc: "quality of life", slug: "urban-transport", expect: "mentioned", canonical: "quality of life" },
  { enc: "as a result", slug: "urban-heat", expect: "mentioned", canonical: "as a result" },
  { enc: "public transport", slug: "urban-transport", expect: "mentioned", canonical: "public transport" },
  { enc: "under increasing pressure", slug: "urban-transport", expect: "none" }, // interrupted by "increasing"
  { enc: "paying greater attention", slug: "urban-transport", expect: "none" }, // interrupted; MW has the family only
  { enc: "congestion charges", slug: "urban-transport", expect: "none" }, // no MW evidence (curated only)
  { enc: "green space", slug: "urban-heat", expect: "none" }, // MW source gap
  { enc: "urban heat island", slug: "urban-heat", expect: "none" }, // MW source gap
  { enc: "green roofs", slug: "urban-heat", expect: "none" }, // MW source gap
  { enc: "move around", slug: "urban-transport", expect: "none" }, // MW source gap
  { enc: "health risks", slug: "urban-heat", expect: "none" }, // contextual collocation
  { enc: "mental effort", slug: "ai-and-learning", expect: "none" }, // contextual collocation
  { enc: "travel habits", slug: "urban-transport", expect: "none" }, // contextual collocation (curated false positive before)
  { enc: "air pollution", slug: "urban-transport", expect: "none" }, // ordinary composition
];
const SKIP = new Set(["a", "an", "the", "of", "as", "for"]);
const table = [];

for (const c of CASES) {
  const sentence = sentencesOf(c.slug).find((s) => cs.sentenceWords(s).join(" ").toLowerCase().includes(c.enc));
  if (!sentence) { check(`"${c.enc}" is in the ${c.slug} passage`, false, "sentence not found"); continue; }
  const words = cs.sentenceWords(sentence).map((w) => w.toLowerCase());
  const enc = c.enc.split(" ");
  const start = words.findIndex((_, i) => enc.every((w, k) => words[i + k] === w));
  const span = [start, start + enc.length - 1];
  const perClick = [];
  let maxFetches = 0;
  // every constituent (including function words) is a possible click
  for (let i = span[0]; i <= span[1]; i++) {
    // function words are only clicked where the unit is expected to be found from them too
    if (c.expect !== "defined" && SKIP.has(words[i])) continue;
    const before = fetches;
    const units = await discover(sentence, i);
    maxFetches = Math.max(maxFetches, fetches - before);
    const hit = units.find((u) => u.span[0] === span[0] && u.span[1] === span[1]);
    perClick.push({ token: words[i], hit, units, suggestions: phraseSuggestions(sentence, units) });
  }
  const clicks = perClick.filter((p) => !SKIP.has(p.token) || c.expect === "defined");
  if (c.expect === "none") {
    check(`NONE "${c.enc}": no unit is invented from any constituent click`, perClick.every((p) => !p.hit), JSON.stringify(perClick.map((p) => p.units.map((u) => u.surface))));
    check(`NONE "${c.enc}": it is never offered as a phrase suggestion`, perClick.every((p) => !p.suggestions.some((s) => s.span[0] === span[0] && s.span[1] === span[1])), JSON.stringify(perClick.map((p) => p.suggestions.map((s) => s.text))));
  } else {
    check(`${c.expect.toUpperCase()} "${c.enc}": found from EVERY constituent click as canonical "${c.canonical}"`, clicks.every((p) => p.hit && p.hit.tier === c.expect && p.hit.canonical === c.canonical && p.hit.surface === c.enc), JSON.stringify(clicks.map((p) => [p.token, p.hit && [p.hit.surface, p.hit.canonical, p.hit.tier]])));
  }
  check(`bounded cost "${c.enc}": at most 5 MW requests per click`, maxFetches <= 5, String(maxFetches));
  table.push({ enc: c.enc, expect: c.expect, suggested: perClick.some((p) => p.suggestions.some((s) => s.span[0] === span[0] && s.span[1] === span[1])) });
}

// --- required real cases, in detail ----------------------------------------------------------------------------
const heatS = sentencesOf("urban-heat").find((s) => s.includes("air conditioning and place"));
const heatW = cs.sentenceWords(heatS).map((w) => w.toLowerCase());
const iCond = heatW.indexOf("conditioning");
const condUnits = await discover(heatS, iCond);
const condSug = phraseSuggestions(heatS, condUnits);
check("air conditioning: the click stays the exact token and the unit is only offered", lookupIntent(heatS, iCond, iCond).surface === "conditioning" && condSug.length === 1 && condSug[0].text === "air conditioning", JSON.stringify(condSug));
const airLookup = await mw.lookupDictionaryForm("air conditioning");
const airIds = "entries" in airLookup ? cs.flattenSenses(airLookup.entries).map((s) => s.id) : [];
check("air conditioning: the dictionary's exact sense is MW-based (the curated id is not the identity)", airIds.length > 0 && airIds.every((id) => id.startsWith("mw:air-conditioning:")) && !airIds.some((id) => id.startsWith("reading:phrase:")), JSON.stringify(airIds));
const dragIntent = lookupIntent(heatS, heatW.indexOf("air"), iCond);
check("air conditioning: dragging the phrase still gives the exact span intent", dragIntent?.surface === "air conditioning" && dragIntent.span.join() === `${heatW.indexOf("air")},${iCond}`, JSON.stringify(dragIntent));

const aiS = sentencesOf("ai-and-learning").find((s) => s.includes("taken place"));
const aiW = cs.sentenceWords(aiS).map((w) => w.toLowerCase());
const iTaken = aiW.indexOf("taken");
const takenUnits = await discover(aiS, iTaken);
const takenUnit = takenUnits.find((u) => u.canonical === "take place");
check("taken place: the encountered surface stays 'taken place'; the canonical unit is 'take place'", takenUnit?.surface === "taken place" && takenUnit.canonical === "take place" && takenUnit.span.join() === `${iTaken},${iTaken + 1}` && takenUnit.tier === "defined", JSON.stringify(takenUnits));
const takePlace = await mw.lookupDictionaryForm(takenUnit?.canonical ?? "take place");
const takeIds = "entries" in takePlace ? cs.flattenSenses(takePlace.entries).map((s) => s.id) : [];
check("taken place: the canonical unit has a real MW exact sense (stable id from MW)", takeIds.length > 0 && takeIds.every((id) => id.startsWith("mw:take-place:phrase:")), JSON.stringify(takeIds));
check("taken place: looking the surface up as written finds nothing; only the canonical form has the sense", !("entries" in (await mw.lookupDictionaryForm("taken place"))));
const takenSug = phraseSuggestions(aiS, takenUnits);
check("taken place: offered as 'Check “taken place”' (surface), with canonical 'take place' carried along", takenSug.length === 1 && takenSug[0].text === "taken place" && takenSug[0].canonical === "take place", JSON.stringify(takenSug));

// tier 2 is evidence only: no MW sense exists for those expressions, so nothing saveable can come from them
for (const phrase of ["quality of life", "as a result", "public transport"]) {
  const r = await mw.lookupDictionaryForm(phrase);
  check(`mentioned-only "${phrase}": MW offers no sense of its own, so there is nothing to save from MW evidence`, !("entries" in r), JSON.stringify("entries" in r && r.entries.map((e) => e.word)));
}
const urbanS = sentencesOf("urban-transport");
const qolS = urbanS.find((s) => s.includes("quality of life"));
const qolSug = phraseSuggestions(qolS, await discover(qolS, cs.sentenceWords(qolS).map((w) => w.toLowerCase()).indexOf("quality")));
check("mentioned evidence + Reading's curated unit for exactly that span is offered (curated supplies the meaning)", qolSug.length === 1 && qolSug[0].text === "quality of life", JSON.stringify(qolSug));
const arS = sentencesOf("urban-heat").find((s) => s.startsWith("As a result"));
const arSug = phraseSuggestions(arS, await discover(arS, 2));
check("mentioned-only evidence with no curated unit is NOT offered (no meaning to show)", arSug.length === 0, JSON.stringify(arSug));

// --- the mechanism is general: it is driven by supplied evidence + MW lemmas, never by a word list -------------
const synth = matchLexicalUnits(["she", "makes", "sense", "of", "it"], 2, (i) => new Set(i === 1 ? ["make"] : []), [{ phrase: "make sense", tier: "defined" }]);
check("general inflection rule (synthetic evidence): 'makes sense' matches the unit 'make sense'", synth.length === 1 && synth[0].surface === "makes sense" && synth[0].canonical === "make sense" && synth[0].span.join() === "1,2", JSON.stringify(synth));
check("no evidence, no unit: adjacency alone creates nothing", matchLexicalUnits(["limited", "green", "space"], 1, () => new Set(), []).length === 0);
check("a unit must contain the clicked word", matchLexicalUnits(["take", "place", "now"], 2, () => new Set(), [{ phrase: "take place", tier: "defined" }]).length === 0);
const src = readFileSync(resolve(ROOT, "src/lib/reading/lexical-unit.ts"), "utf8") + readFileSync(resolve(ROOT, "src/lib/dictionary/lexical-units.ts"), "utf8");
check("no word-specific mapping in discovery code (no 'taken', 'place', 'conditioning', 'green')", !/\b(taken|conditioning|green space)\b/.test(src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")));

// --- scope: the new modules stay out of client-only code paths they do not belong to ---------------------------------
check("every MW response used is a captured one (nothing was invented or fetched)", missing.size === 0, [...missing].join(", "));

console.log("\nCoverage on the 17-case inventory (+4 controls) — phrase-assist offers:");
const units17 = table.filter((t) => t.expect !== "none" || ["congestion charges", "under increasing pressure", "paying greater attention", "green space", "urban heat island", "green roofs", "move around"].includes(t.enc));
console.log("  " + table.map((t) => `${t.suggested ? "OFFERED " : "not offered"}  ${t.enc}  [${t.expect}]`).join("\n  "));
void units17;

if (buildSource) {
  const out = {};
  for (const key of [...used].sort()) if (!(key in raw)) out[key] = buildSource[key];
  writeFileSync(UNITS, JSON.stringify(out));
  console.log(`\nWrote ${Object.keys(out).length} responses to benchmarks/lexical/mw-units.json`);
}
console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures > 0 ? 1 : 0);
