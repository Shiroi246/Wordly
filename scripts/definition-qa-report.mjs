// Offline QA REPORT for learner-hostile source-definition candidates. It only flags; it never changes runtime meaning,
// glosses or data. Structural patterns only (no word list), deliberately conservative.
//
//   npm run qa:definitions
//
// Classes:
//   circular-morphological  a templated frame ("In a(n) X manner", "The state/quality of being X") where X is the headword's
//                           own base (shares a long stem with it), so the definition restates the word.
//   cross-reference-only    the definition is only a pointer ("Alternative form of ...", "Plural of ...", "See ...").
//   dictionary-shorthand    editorial abbreviations a learner may not parse (sb, sth, esp., usu., abbr., cf., ...).
//
// Inputs: the bounded Wiktionary subset, the frozen live WiktAPI captures (spikes/wiktapi/raw, local), and the captured
// Merriam-Webster entries (benchmarks/lexical/mw-raw.json). Whatever is absent is skipped and said so.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
register("data:text/javascript," + encodeURIComponent("import { readFileSync } from \"node:fs\"; import { fileURLToPath } from \"node:url\"; export async function load(url, context, next) { if (url.startsWith(\"file:\") && url.endsWith(\".json\")) return { format: \"json\", source: readFileSync(fileURLToPath(url), \"utf8\"), shortCircuit: true }; return next(url, context); }"));
delete process.env.ANTHROPIC_API_KEY;
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";
const href = (p) => pathToFileURL(resolve(ROOT, p)).href;
const readJson = (p) => { try { return JSON.parse(readFileSync(resolve(ROOT, p), "utf8")); } catch { return null; } };

// ---- the detector (pure; exported shape: classify(headword, definition) -> class[]) ---------------------------------------
const words = (text) => text.toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g) ?? [];
function sharesStem(headword, base) {
  const a = headword.toLowerCase(), b = base.toLowerCase();
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n >= 4 && n >= Math.ceil(b.length * 0.6);
}
const FRAMES = [
  /^(?:in|with|by) an? ([a-z-]+) (?:manner|way|fashion)\b/i,
  /^(?:the )?(?:state|quality|condition|fact|degree|property) of being (?:an? )?([a-z-]+)\b/i,
  /^(?:the )?(?:state|quality|condition) of having ([a-z-]+)\b/i,
  /^(?:somebody|someone|one|a person|something) (?:who|that) ([a-z]+)s?\b/i,
];
const POINTERS = /^(?:see|compare|cf\.?)\s|^(?:alternative|obsolete|archaic|dated|nonstandard|eye dialect)?\s*(?:form|spelling|variant|misspelling|abbreviation|contraction|initialism|acronym|plural|singular|past tense|past participle|present participle|comparative|superlative|synonym) of\b/i;
const SHORTHAND = /\b(?:sb|sth|esp|usu|abbr|cf|ie|eg)\b\.?|\b(?:i\.e|e\.g)\./i;
export function classify(headword, definition) {
  const text = definition.trim();
  const out = [];
  const head = headword.split(" ").pop();
  for (const frame of FRAMES) {
    const m = text.match(frame);
    if (m && sharesStem(head, m[1])) { out.push("circular-morphological"); break; }
  }
  if (POINTERS.test(text)) out.push("cross-reference-only");
  if (SHORTHAND.test(text)) out.push("dictionary-shorthand");
  return out;
}

// ---- gather -----------------------------------------------------------------------------------------------------------------
const items = [];
const add = (source, headword, id, definition) => { if (headword && definition) items.push({ source, headword, id, definition }); };
const notes = [];

const subset = await import(href("src/data/lexical-sources/wiktionary-subset.ts"));
const fb = await import(href("src/lib/dictionary/fallback-wiktionary.ts"));
for (const entry of subset.WIKTIONARY_SUBSET.entries) {
  const ids = fb.wiktionarySenseIds(entry);
  for (const sense of entry.senses) if (ids.has(sense)) add("wiktionary-subset", entry.word, ids.get(sense), (sense.glosses ?? []).join(" — "));
}

const RAW = resolve(ROOT, "spikes/wiktapi/raw");
if (existsSync(RAW)) {
  const wk = await import(href("src/lib/dictionary/wiktionary.ts"));
  const stub = async (url) => {
    const parts = decodeURIComponent(String(url).split("/word/")[1]).split("/");
    const file = resolve(RAW, `${parts[0].trim().toLowerCase().split(" ").join("_")}.${parts[1] === "definitions" ? "definitions" : "full"}.json`);
    if (!existsSync(file)) return new Response("{}", { status: 404 });
    const { status, body } = JSON.parse(readFileSync(file, "utf8"));
    return new Response(JSON.stringify(body), { status });
  };
  for (const file of readdirSync(RAW).filter((f) => f.endsWith(".definitions.json"))) {
    const word = file.replace(".definitions.json", "").split("_").join(" ");
    const r = await wk.lookupWiktionary(word, { fetch: stub });
    if (r.status === "found") for (const c of r.candidates) add("wiktapi-capture", c.headword, `${c.headword}|${c.partOfSpeech}`, c.definition);
  }
} else notes.push("spikes/wiktapi/raw absent: live Wiktionary captures skipped");

const mwRaw = readJson("benchmarks/lexical/mw-raw.json");
if (mwRaw) {
  globalThis.fetch = async (url) => {
    const key = decodeURIComponent(String(url).split("/json/")[1].split("?")[0]).toLowerCase();
    return new Response(JSON.stringify(key in mwRaw ? mwRaw[key] : []), { status: 200 });
  };
  const mw = await import(href("src/lib/dictionary/mw.ts"));
  for (const key of Object.keys(mwRaw)) {
    const r = await mw.lookupDictionaryWord(key).catch(() => null);
    for (const entry of r?.entries ?? []) for (const m of [...entry.meanings, ...(entry.noteSenses ?? [])]) add("mw-capture", entry.word, `mw:${entry.word}:${entry.partOfSpeech}`, m.definition);
  }
} else notes.push("benchmarks/lexical/mw-raw.json absent: Merriam-Webster skipped");

// ---- report -----------------------------------------------------------------------------------------------------------------
const flagged = items.map((item) => ({ ...item, classes: classify(item.headword, item.definition) })).filter((item) => item.classes.length > 0);
console.log(`Definition QA (report only; nothing is changed). Scanned ${items.length} source definitions; flagged ${flagged.length}.`);
for (const note of notes) console.log(`  note: ${note}`);
for (const cls of ["circular-morphological", "cross-reference-only", "dictionary-shorthand"]) {
  const hits = flagged.filter((item) => item.classes.includes(cls));
  const bySource = {};
  for (const hit of hits) bySource[hit.source] = (bySource[hit.source] ?? 0) + 1;
  console.log(`\n${cls}: ${hits.length} ${JSON.stringify(bySource)}`);
  for (const hit of hits.slice(0, 8)) console.log(`  [${hit.source}] ${hit.headword}: ${hit.definition.slice(0, 110)}${cls === "dictionary-shorthand" ? `  <- matched "${(hit.definition.match(SHORTHAND) ?? [""])[0]}"` : ""}`);
}
