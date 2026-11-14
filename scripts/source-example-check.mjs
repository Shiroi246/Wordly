// Source-example preservation POC: the live Wiktionary fallback must keep each exact sense's own source example.
//
//   npm run test:source-examples
//
// Offline. Frozen WiktAPI captures come from the LOCAL, git-ignored spikes/wiktapi/raw (cases are skipped, and counted,
// when absent); logic cases use synthetic candidates. Nothing is generated and no word has special handling.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
delete process.env.ANTHROPIC_API_KEY; // Vietnamese enrichment is a separate boundary
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";
const RAW = resolve(ROOT, "spikes/wiktapi/raw");
const slug = (w) => w.trim().toLowerCase().split(" ").join("_");
const wikt = async (url) => {
  const parts = decodeURIComponent(String(url).split("/word/")[1]).split("/");
  const endpoint = parts[1] === "definitions" ? "definitions" : "full";
  const file = resolve(RAW, `${slug(parts[0])}.${endpoint}.json`);
  if (!existsSync(file)) return new Response(JSON.stringify({ error: true }), { status: 404 });
  const { status, body } = JSON.parse(readFileSync(file, "utf8"));
  return new Response(JSON.stringify(body), { status });
};
const href = (p) => pathToFileURL(resolve(ROOT, p)).href;
const fw = await import(href("src/lib/dictionary/fallback-wiktionary.ts"));
const wk = await import(href("src/lib/dictionary/wiktionary.ts"));
const fit = await import(href("src/lib/reading/example-fit.ts"));
const ses = await import(href("src/lib/reading/session.ts"));

let pass = 0, fail = 0, skipped = 0;
const check = (name, ok, detail = "") => { if (ok) pass++; else { fail++; console.log(`FAIL  ${name} ${detail}`); } };
const meanings = (entries) => entries.flatMap((e) => e.meanings);
const cand = (definition, example, pos = "adverb") => ({ provider: "wiktionary", surfaceForm: "w", headword: "w", partOfSpeech: pos, definition, ...(example ? { example } : {}), provenance: { source: "Wiktionary" } });

// 1-5: logic
{
  const a = cand("In a way that is first.", "The first example sentence.");
  const b = cand("In a way that is second.", "A different second sentence.");
  const c = cand("In a way that is third and has none.");
  const withEx = meanings(await fw.entriesFromWiktionaryCandidates([a, b, c]));
  const without = meanings(await fw.entriesFromWiktionaryCandidates([a, b, c].map(({ example, ...rest }) => rest)));
  check("1 an exact-sense example is retained", withEx[0].examples[0] === "The first example sentence.");
  check("2 sibling senses keep their own examples (no leakage)", withEx[1].examples.join() === "A different second sentence." && withEx[0].examples.length === 1 && withEx[1].examples.length === 1);
  check("3 a sense without a source example has none (nothing generated)", withEx[2].examples.length === 0 && without.every((m) => m.examples.length === 0));
  check("4 deterministic ids unchanged by example preservation", withEx.map((m) => m.id).join() === without.map((m) => m.id).join() && withEx.every((m) => /^wikt:w:adv:/.test(m.id)));
  check("5 definitions and attribution unchanged", withEx.every((m, i) => m.definition === without[i].definition && JSON.stringify(m.source) === JSON.stringify(without[i].source) && m.source.provider === "wiktionary"));
  const dup = meanings(await fw.entriesFromWiktionaryCandidates([cand("Same gloss here.", "One."), cand("Same gloss here.", "Two.")]));
  check("2 same-gloss siblings keep distinct ids and their own examples", dup.length === 2 && dup[0].id !== dup[1].id && dup[0].examples[0] === "One." && dup[1].examples[0] === "Two.");
}

// 6-7: frozen captures
const lookup = async (w) => existsSync(resolve(RAW, `${slug(w)}.definitions.json`)) ? wk.lookupWiktionary(w, { fetch: wikt }) : null;
for (const [word, expected] of [["independently", "Both teams worked out the answers independently."], ["efficiently", null]]) {
  const r = await lookup(word);
  if (!r) { skipped++; console.log(`SKIP  ${word} (capture not present locally)`); continue; }
  if (r.status !== "found") { check(`6/7 ${word} found`, false, r.status); continue; }
  const src = r.candidates.map((x) => x.example).filter(Boolean);
  const ms = meanings(await fw.entriesFromWiktionaryCandidates(r.candidates));
  const kept = ms.flatMap((m) => m.examples);
  check(`6/7 ${word}: preserved examples are exactly the source's, in order, unmodified`, JSON.stringify(kept) === JSON.stringify(src), JSON.stringify({ src, kept }));
  if (expected) check(`6 ${word}: source example preserved`, kept.includes(expected), JSON.stringify(kept));
  console.log(`info ${word}: ${r.candidates.length} candidates, examples ${JSON.stringify(kept)}`);
}

// 8: MW example handling is not touched by this change
check("8 MW sense examples are untouched (mw.ts keeps `examples` per meaning)", /examples: examples\.slice\(0, MAX_EXAMPLES\)/.test(readFileSync(resolve(ROOT, "src/lib/dictionary/mw.ts"), "utf8")));

// 9: exampleForEncounter policy
check("9 rejects the Reading sentence itself", fit.exampleForEncounter({ lemma: "w", example: "The plan works." }, "w", "the plan works.") === null);
check("9 rejects an example lacking the encountered inflected form", fit.exampleForEncounter({ lemma: "great", example: "All creatures great and small." }, "greater", "It is greater.") === null);
check("9 accepts an example containing the encountered form", fit.exampleForEncounter({ lemma: "great", example: "A greater good." }, "greater", "It is greater.") === "A greater good.");

// 10: saving keeps the encounter sentence, not the source example
{
  const sense = { id: "wikt:w:adv:1", lemma: "w", partOfSpeech: "adverb", definition: "d", example: "Source example." };
  const m = ses.sessionMeaningFor({ sentence: "The reading sentence.", span: [1, 1] }, sense, []);
  const item = JSON.stringify(ses.savedItemFor(m, "2026-01-01"));
  check("10 saved encounter keeps the Reading sentence, not the dictionary example", item.includes("The reading sentence.") && !item.includes("Source example."));
}

// Reading display policy (amended): a short/controlled gloss no longer suppresses a compatible exact-sense example.
{
  const panel = readFileSync(resolve(ROOT, "src/components/prototype/reading-panel.tsx"), "utf8").replace(/\r\n/g, "\n");
  const re = panel.slice(panel.indexOf("function ReadingExample"), panel.indexOf("function JustOneWord"));
  check("R1/R2 display is gated by exampleForEncounter only (no gloss-length/controlled condition)", re.includes("exampleForEncounter(sense, selection.surface, selection.sentence)") && !/exampleHelps|readingGloss|controlled/.test(re) && !ses.exampleHelps);
  check("R5 no example -> renders nothing (no empty Example section)", re.includes("if (example === null) return null;"));
  check("R label is Example", re.includes(">Example</p>") && !panel.includes("Another example"));
  const uses = [...panel.matchAll(/<ReadingExample selection=\{selection\} sense=\{(\w+)\}/g)].map((m) => m[1]);
  check("R6 ReadingExample is used only for the active sense (resolved, chosen, singular), never inside the chooser list", uses.join() === "sense,chosen,only");
  const g = { lemma: "w", example: "Both teams worked out the answers independently." };
  check("R3 the Reading sentence itself is rejected even with a short gloss", fit.exampleForEncounter(g, "w", "Both teams worked out the answers independently.") === null);
  check("R1/R2 a compatible example shows for a controlled short gloss and for an uncurated short gloss", fit.exampleForEncounter(g, "w", "Other.") === g.example && ses.readingGloss({ id: "mw:pollution:noun:1", definition: "x" }).controlled && !ses.readingGloss({ id: "wikt:zz:adv:00000000", definition: "Short.", source: { provider: "wiktionary" } }).controlled);
  const ind = await lookup("independently");
  if (ind?.status === "found") {
    const m = meanings(await fw.entriesFromWiktionaryCandidates(ind.candidates))[0];
    check("R10 independently: the preserved example displays through exampleForEncounter", fit.exampleForEncounter({ lemma: "independently", example: m.examples[0] }, "independently", "They work independently of each other.") === "Both teams worked out the answers independently.");
  }
}

// audit (evaluation only; no production filter is tuned to it)
{
  const words = existsSync(RAW) ? [...new Set(readdirSync(RAW).filter((f) => f.endsWith(".definitions.json")).map((f) => f.replace(".definitions.json", "")))] : [];
  let queried = 0, wordsWithEx = 0, senses = 0, withExample = 0; const sample = [];
  for (const w of words) {
    const r = await wk.lookupWiktionary(w.split("_").join(" "), { fetch: wikt });
    if (r.status !== "found") continue;
    queried++;
    const ex = r.candidates.filter((c) => c.example);
    senses += r.candidates.length; withExample += ex.length; if (ex.length) wordsWithEx++;
    for (const c of ex) sample.push({ w, ex: c.example });
  }
  console.log(`audit: ${words.length} captured words, ${queried} found, ${wordsWithEx} with >=1 source example; ${withExample}/${senses} senses carry an example`);
  const n = (text) => text.split(/\s+/).length;
  console.log("audit quality classes:", JSON.stringify({ under4Words: sample.filter((x) => n(x.ex) < 4).length, over25Words: sample.filter((x) => n(x.ex) > 25).length, noEndPunctuation: sample.filter((x) => !/[.!?”"]$/.test(x.ex)).length, lacksHeadwordStem: sample.filter((x) => !x.ex.toLowerCase().includes(x.w.split("_")[0].slice(0, 4))).length }));
}
console.log(`\nsource-examples: ${pass} passed, ${fail} failed, ${skipped} skipped`);
process.exit(fail === 0 ? 0 : 1);
