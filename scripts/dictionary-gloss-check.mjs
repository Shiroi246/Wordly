// Dictionary learner-meaning integration: the Dictionary consumes the SAME shared exact-sense learner-gloss resolution
// Reading and Practice use, while the source definition stays source truth.
//
//   npm run test:dictionary-gloss
//
// Offline. Frozen WiktAPI captures come from the LOCAL, git-ignored spikes/wiktapi/raw (skipped, and counted, when absent).
import { existsSync, readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
delete process.env.ANTHROPIC_API_KEY;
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
const ses = await import(href("src/lib/reading/session.ts"));
const wk = await import(href("src/lib/dictionary/wiktionary.ts"));
const fw = await import(href("src/lib/dictionary/fallback-wiktionary.ts"));

let pass = 0, fail = 0, skipped = 0;
const check = (name, ok, detail = "") => { if (ok) pass++; else { fail++; console.log(`FAIL  ${name} ${detail}`); } };
const SRC = { provider: "wiktionary", entry: "x", url: "u", license: "CC BY-SA 4.0", licenseUrl: "l" };

// ---- the shared resolver: curated Wiktionary exact senses (generic, three different words) ------------------------------------------------------
const cases = [
  ["wikt:efficiently:adv:7c9d7cef", "In an efficient manner.", "In a way that gets good results without wasting time or effort"],
  ["wikt:independently:adv:0506322a", "In an independent manner.", "Without depending on or being controlled by someone or something else"],
  ["wikt:availability:noun:a61ddbe8", "The quality of being available.", "The state of being free, ready, or possible to get or use"],
];
for (const [id, definition, gloss] of cases) {
  const g = ses.dictionaryLearnerGloss({ id, definition, source: SRC });
  check(`${id}: Dictionary gets the existing curated learner gloss (capitalised)`, g === gloss, JSON.stringify(g));
  check(`${id}: it is the SAME text Reading shows (shared resolver, not a Dictionary table)`, g === ses.readingGloss({ id, definition, source: SRC }).text, JSON.stringify(g));
}

// ---- no invented gloss ---------------------------------------------------------------------------------------------------------------------
check("densely (deliberately not glossed): no invented or narrowed gloss, the source stays primary", ses.dictionaryLearnerGloss({ id: "wikt:densely:adv:cd8e1d47", definition: "In a dense manner.", source: SRC }) === null);
check("an uncurated Wiktionary sense: no gloss", ses.dictionaryLearnerGloss({ id: "wikt:something:noun:12345678", definition: "A verbatim source gloss: kept whole.", source: SRC }) === null);
check("an ordinary MW meaning with no curated gloss is unchanged (the mechanical trimming fallback is NOT a learner gloss)", ses.dictionaryLearnerGloss({ id: "mw:count:verb:7", definition: "to be important: to have value" }) === null);
check("a curated MW exact sense DOES use the shared gloss (generic across MW and Wiktionary)", (() => { const g = ses.dictionaryLearnerGloss({ id: "mw:pollution:noun:1", definition: "the action of polluting the air, water, or land with harmful materials" }); return g === ses.readingGloss({ id: "mw:pollution:noun:1", definition: "x" }).text && g !== null; })());
check("an explicit sense shortGloss wins and is used", ses.dictionaryLearnerGloss({ id: "wikt:q:noun:1", definition: "A long source gloss that is verbose.", shortGloss: "a verbose thing" }) === "A verbose thing");
check("no duplicate text: a gloss that only restates the source definition (case, spacing, final full stop) is dropped", ses.dictionaryLearnerGloss({ id: "wikt:q:noun:2", definition: "In  an efficient manner.", shortGloss: "in an efficient manner" }) === null);
check("the resolver does not change the source definition", (() => { const sense = { id: "wikt:efficiently:adv:7c9d7cef", definition: "In an efficient manner.", source: SRC }; ses.dictionaryLearnerGloss(sense); return sense.definition === "In an efficient manner."; })());

// ---- frozen live captures: the hydrated sense keeps its source definition and attribution ----------------------------------------------------
for (const word of ["efficiently", "independently"]) {
  if (!existsSync(resolve(RAW, `${slug(word)}.definitions.json`))) { skipped++; console.log(`SKIP  ${word} (capture not present locally)`); continue; }
  const r = await wk.lookupWiktionary(word, { fetch: wikt });
  if (r.status !== "found") { check(`${word} found`, false, r.status); continue; }
  const m = (await fw.entriesFromWiktionaryCandidates(r.candidates)).flatMap((e) => e.meanings)[0];
  const g = ses.dictionaryLearnerGloss({ id: m.id, definition: m.definition, shortGloss: m.shortGloss, source: m.source });
  check(`${word}: the hydrated exact sense gets the curated gloss and keeps its verbatim source definition and attribution`, g !== null && g.toLowerCase() !== m.definition.toLowerCase() && m.definition.length > 0 && m.source?.provider === "wiktionary" && /^wikt:/.test(m.id), JSON.stringify({ id: m.id, g, def: m.definition }));
  if (word === "efficiently") check("efficiently: source definition is `In an efficient manner.`", m.definition === "In an efficient manner.", m.definition);
}

// ---- the Dictionary surface (source checks: the .tsx cannot be imported by the Node loader) ------------------------------------------------------
const api = readFileSync(resolve(ROOT, "src/components/dictionary/api-entry.tsx"), "utf8").split("\r\n").join("\n");
const count = (text, needle) => text.split(needle).length - 1;
check("ApiEntry calls the shared resolver with the exact id, source definition, own shortGloss and source", api.includes('import { dictionaryLearnerGloss } from "@/lib/reading/session";') && api.includes("dictionaryLearnerGloss({ id, definition: meaning.definition, shortGloss: meaning.shortGloss, source: meaning.source })"));
check("no Dictionary-specific gloss table or second resolution (no gloss data imported, no local gloss logic)", !api.includes("practice-glosses") && !api.includes("short-glosses") && !api.includes("PRACTICE_GLOSSES") && !api.includes("WIKTIONARY_SHORT_GLOSSES"));
// Original Dictionary interaction model: ONE definition per sense, in the normal slot. No extra definition layer, no disclosure.
check("a curated gloss occupies the normal definition slot (`learnerGloss ?? definition`), never both", api.includes("{learnerGloss ?? definition}") && count(api, "{learnerGloss ?? definition}") === 1 && !api.includes("{definition}</p>") && !api.includes("<span className=\"font-medium\">Full definition"));
check("no `Source definition` UI of any kind: no details/summary, no Full definition, no raw definition under a gloss", !api.includes("<details") && !api.includes("<summary") && !api.includes("Source definition") && !api.includes("Full definition") && !api.includes("data-source-definition"));
check("SourceNote remains as small secondary attribution (nothing is shown for MW)", api.includes("<SourceNote source={meaning.source} className=\"mt-3\" />") && count(api, "<SourceNote") === 1);
check("examples stay directly visible under the definition, and Vietnamese stays normal support", api.includes("&ldquo;{example}&rdquo;") && api.includes("meaning.definitionVi") && api.indexOf("{learnerGloss ?? definition}") < api.indexOf("meaning.definitionVi") && api.indexOf("meaning.definitionVi") < api.indexOf("&ldquo;{example}&rdquo;"));
check("no Related words / per-sense synonym rendering remains (data untouched)", !api.includes("Related words") && !api.includes("data-related-words") && !api.includes("meaning.synonyms") && !api.includes("Synonyms"));
check("Add still saves the SOURCE definition (capitalised as before), exact id, source, examples; Added follows the id", api.includes("                              definition,\n") && api.includes("                              id,\n") && api.includes("...(meaning.source ? { source: meaning.source } : {})") && api.includes("...(example ? { example } : {})") && api.includes("isAdded={savedIds.has(id)}") && !api.includes("definition: learnerGloss"));
check("selected/focus, VI, examples and source attribution render paths are intact", api.includes("selectedMeaningId === id") && api.includes("meaning.definitionVi") && api.includes("&ldquo;{example}&rdquo;") && api.includes("<SourceNote source={meaning.source}"));

console.log(`\ndictionary-gloss: ${pass} passed, ${fail} failed, ${skipped} skipped`);
process.exit(fail === 0 ? 0 : 1);
