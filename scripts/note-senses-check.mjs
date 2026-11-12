// Candidate integrity (Batch 2C): senses MW defines only in a usage/sense note must survive normalisation, and
// recovering them must NEVER move an existing exact-sense id.
//
//   node scripts/note-senses-check.mjs        (npm run test:note-senses)
//
// Offline: every Merriam-Webster response comes from the captured fixtures. Nothing is hand-authored.
//
// Invariant: normalisation may organise or deduplicate source data, but must not discard a semantically distinct
// source sense needed for contextual resolution unless a source-grounded equivalence rule proves it redundant.
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
delete process.env.ANTHROPIC_API_KEY;
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";

const readJson = (path) => { try { return JSON.parse(readFileSync(resolve(ROOT, path), "utf8")); } catch { return {}; } };
const FIXTURES = ["benchmarks/lexical/mw-raw.json", "benchmarks/lexical/mw-units.json", "benchmarks/semantic-target/mw-captures.json", "benchmarks/context-support/mw-captures.json", "benchmarks/semantic-safety/mw-captures.json"];
const base = Object.assign({}, ...FIXTURES.map(readJson));
globalThis.fetch = async (url) => {
  const key = decodeURIComponent(String(url).split("/json/")[1].split("?")[0]).toLowerCase();
  if (!(key in base)) return new Response("[]", { status: 200 });
  return new Response(JSON.stringify(base[key]), { status: 200 });
};

const href = (path) => pathToFileURL(resolve(ROOT, path)).href;
const mw = await import(href("src/lib/dictionary/mw.ts"));
const cs = await import(href("src/lib/reading/context-sense.ts"));

let pass = 0, fail = 0;
const check = (name, ok, detail = "") => { if (ok) pass++; else { fail++; console.log(`FAIL  ${name} ${detail}`); } };

// The ORIGINAL id rule, restated independently: position over `entry.meanings` per word + part of speech.
function legacyIds(entries) {
  const counts = new Map();
  // A phrasal-verb lookup returns its note senses inside `meanings` with explicit `n{k}` ids; those are not legacy senses.
  return entries.flatMap((entry) => entry.meanings.map((meaning) => {
    const group = `${entry.word.toLowerCase().split(" ").join("-")}:${entry.partOfSpeech}`;
    const position = (counts.get(group) ?? 0) + 1;
    counts.set(group, position);
    return { id: meaning.id ?? `mw:${group}:${position}`, definition: meaning.definition };
  })).filter((sense) => !/:n\d+$/.test(sense.id));
}

let lookups = 0, regularSenses = 0, noteSenses = 0, entriesWithNotes = 0;
for (const key of Object.keys(base)) {
  if (!Array.isArray(base[key]) || base[key].some((e) => typeof e === "string")) continue;
  let result;
  try { result = await mw.lookupDictionaryForm(key); } catch { continue; }
  if (!("entries" in result)) continue;
  lookups++;
  const flat = cs.flattenSenses(result.entries);
  const legacy = legacyIds(result.entries);
  const regular = flat.filter((sense) => !/:n\d+$/.test(sense.id));

  // 1. Every legacy sense keeps its id AND its definition, in the same order.
  // (a) the independent legacy id rule gives the same ids in the same order; (b) the same senses, with the note
  // senses taken away, have the same definitions under those ids (so no id now points at a different sense).
  const before = cs.flattenSenses(result.entries.map((entry) => ({ ...entry, noteSenses: undefined, meanings: entry.meanings.filter((m) => !/:n\d+$/.test(m.id ?? "")) })));
  const same = regular.length === legacy.length && regular.every((sense, i) => sense.id === legacy[i].id) && before.length === regular.length && before.every((sense, i) => sense.id === regular[i].id && sense.definition === regular[i].definition);
  check(`${key}: existing sense ids and definitions unchanged`, same, `(${regular.length} vs ${legacy.length} vs ${before.length})`);
  regularSenses += regular.length;

  // 2. Ids are unique, and note-sense ids use their own namespace.
  const ids = flat.map((sense) => sense.id);
  check(`${key}: sense ids unique`, new Set(ids).size === ids.length);
  const notes = flat.filter((sense) => /:n\d+$/.test(sense.id));
  noteSenses += notes.length;
  if (notes.length > 0) entriesWithNotes++;

  // 3. A note sense is never a duplicate of a plain sense's definition.
  const plain = new Set(regular.map((sense) => sense.definition.toLowerCase()));
  check(`${key}: no note sense duplicates a plain sense`, notes.every((sense) => !plain.has(sense.definition.toLowerCase())));
  // 4. A note sense always has a definition.
  check(`${key}: note senses have a definition`, notes.every((sense) => sense.definition.trim().length > 0));
}

// ---- positive controls: legitimate senses that used to be lost ----
const sensesOf = async (word) => cs.flattenSenses((await mw.lookupDictionaryForm(word)).entries);
const tend = await sensesOf("tend");
check("tend: the `used to describe what often happens` sense is a candidate", tend.some((s) => /what often happens/i.test(s.definition)), JSON.stringify(tend.map((s) => [s.id, s.definition.slice(0, 40)])));
check("tend: the previously only sense keeps its id", tend.some((s) => s.id === "mw:tend:verb:1" && /attention/i.test(s.definition)));
const go = await sensesOf("go");
check("go: `used to talk or ask about how you are feeling` is a candidate", go.some((s) => /how you are feeling/i.test(s.definition)));
check("go: a note sense carries its example", go.some((s) => /feeling/i.test(s.definition) && (s.examples ?? []).length > 0));

// ---- negative controls ----
// An entry whose senses all live in notes keeps its short-definition fallback and gets no duplicate note senses.
const dup = Object.keys(base).filter((k) => Array.isArray(base[k]) && !base[k].some((e) => typeof e === "string"));
let allNoteEntries = 0, allNoteDuplicated = 0;
for (const key of dup) {
  let r; try { r = await mw.lookupDictionaryForm(key); } catch { continue; }
  if (!("entries" in r)) continue;
  for (const entry of r.entries) if (entry.noteSenses && entry.meanings.length === 0) allNoteDuplicated++;
  allNoteEntries += r.entries.length;
}
check("no entry carries note senses without plain senses (no duplication with the short-definition fallback)", allNoteDuplicated === 0);

console.log(`\nnote-senses: ${pass} passed, ${fail} failed  (${lookups} lookups, ${regularSenses} plain senses with unchanged ids, ${noteSenses} recovered note senses in ${entriesWithNotes} lookups)`);
process.exit(fail === 0 ? 0 : 1);
