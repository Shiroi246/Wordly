// Saved Wiktionary exact-sense hydration (My Words -> Dictionary).
//
//   npm run test:wikt-hydration
//
// The production route `GET /api/dictionary/:word?source=wiktionary` is run for real, offline: Merriam-Webster is a
// read-only fixture (and every call to it is counted), WiktAPI comes from the LOCAL, git-ignored captures in
// spikes/wiktapi/raw (cases are skipped, and counted, when absent) plus stubs for the outage / stale cases. The .tsx
// surfaces cannot be imported by the Node loader, so their wiring is checked from source.
import { existsSync, readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
register("data:text/javascript," + encodeURIComponent("import { readFileSync } from \"node:fs\"; import { fileURLToPath } from \"node:url\"; export async function load(url, context, next) { if (url.startsWith(\"file:\") && url.endsWith(\".json\")) return { format: \"json\", source: readFileSync(fileURLToPath(url), \"utf8\"), shortCircuit: true }; return next(url, context); }"));
delete process.env.ANTHROPIC_API_KEY;
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";
delete process.env.WORDLY_WIKTAPI_FALLBACK; // the exact-source route must not depend on the product fallback flag
setInterval(() => {}, 1000);

const readJson = (path) => { try { return JSON.parse(readFileSync(resolve(ROOT, path), "utf8")); } catch { return {}; } };
const mwFixture = Object.assign({}, ...["benchmarks/lexical/mw-raw.json", "benchmarks/lexical/mw-units.json", "benchmarks/semantic-target/mw-captures.json", "benchmarks/context-support/mw-captures.json", "benchmarks/semantic-safety/mw-captures.json"].map(readJson));
const RAW = resolve(ROOT, "spikes/wiktapi/raw");
const slug = (w) => w.trim().toLowerCase().split(" ").join("_");
const calls = { mw: [], wikt: [] };
let wiktMode = "ok"; // ok | http500
globalThis.fetch = async (url) => {
  const u = String(url);
  if (u.includes("dictionaryapi.com/api/v3/references/learners/json/")) {
    const key = decodeURIComponent(u.split("/json/")[1].split("?")[0]).toLowerCase();
    calls.mw.push(key);
    return new Response(JSON.stringify(key in mwFixture ? mwFixture[key] : []), { status: 200 });
  }
  if (u.includes("api.wiktapi.dev/v1/en/word/")) {
    const parts = decodeURIComponent(u.split("/word/")[1]).split("/");
    const endpoint = parts[1] === "definitions" ? "definitions" : "full";
    calls.wikt.push(parts[0]);
    if (wiktMode === "http500") return new Response("error", { status: 500 });
    const file = resolve(RAW, `${slug(parts[0])}.${endpoint}.json`);
    if (existsSync(file)) { const { status, body } = JSON.parse(readFileSync(file, "utf8")); return new Response(JSON.stringify(body), { status }); }
    return new Response(JSON.stringify({ error: true }), { status: 404 });
  }
  return new Response("[]", { status: 200 });
};

const href = (p) => pathToFileURL(resolve(ROOT, p)).href;
const { GET } = await import(href("src/app/api/dictionary/[word]/route.ts"));
const { WIKTIONARY_SUBSET } = await import(href("src/data/lexical-sources/wiktionary-subset.ts"));
const { groupDictionaryLinks } = await import(href("src/lib/my-words-links.ts"));
const call = async (word, query) => (await GET(new Request(`http://localhost/api/dictionary/${encodeURIComponent(word)}${query}`), { params: Promise.resolve({ word }) })).json();
const reset = () => { calls.mw.length = 0; calls.wikt.length = 0; wiktMode = "ok"; };
const hasCapture = (w) => existsSync(resolve(RAW, `${slug(w)}.definitions.json`));

let pass = 0, fail = 0, skipped = 0;
const check = (name, ok, detail = "") => { if (ok) pass++; else { fail++; console.log(`FAIL  ${name} ${detail}`); } };
const ids = (r) => (r.entries ?? []).flatMap((e) => e.meanings.map((m) => m.id));
const read = (path) => readFileSync(resolve(ROOT, path), "utf8").split("\r\n").join("\n");

// ---- 1-2, 4. live exact hydration, independent of the bounded subset ---------------------------------------------------------------------------
const EFF = "wikt:efficiently:adv:7c9d7cef";
if (!hasCapture("efficiently")) { skipped++; console.log("SKIP  efficiently (capture not present locally)"); }
else {
  reset();
  const inSubset = WIKTIONARY_SUBSET.entries.some((e) => e.word === "efficiently");
  const r = await call("efficiently", "?source=wiktionary");
  check("1 an `efficiently`-class live sense is NOT in the bounded subset, yet is hydrated", inSubset === false && Array.isArray(r.entries) && r.entries.length > 0, J(r).slice(0, 150));
  check("2 the hydrated entry contains the requested saved deterministic id", ids(r).includes(EFF), J(ids(r)));
  const meaning = r.entries.flatMap((e) => e.meanings).find((m) => m.id === EFF);
  check("4 source attribution survives on the hydrated meaning (Wiktionary, entry page, license)", meaning?.source?.provider === "wiktionary" && meaning.source.url.includes("wiktionary.org") && meaning.source.license === "CC BY-SA 4.0", J(meaning?.source));
  check("the route asked Wiktionary only: no Merriam-Webster call, no gap discovery, and it did not need the fallback flag", calls.mw.length === 0 && calls.wikt.length > 0 && process.env.WORDLY_WIKTAPI_FALLBACK === undefined, J(calls));
  check("the entry is the normal Dictionary payload shape (entries + collocations) with no wordFamily or MW field", Array.isArray(r.collocations) && !("wordFamily" in r) && r.entries.every((e) => e.meanings.every((m) => m.source)), J(Object.keys(r)));
}
function J(v) { return JSON.stringify(v); }

// ---- 10. provider answered but the exact id is not in it: the client treats that as stale -----------------------------------------------------
if (hasCapture("independently")) {
  reset();
  const r = await call("independently", "?source=wiktionary");
  check("independently hydrates (a sibling-less, live, non-MW sense)", ids(r).includes("wikt:independently:adv:0506322a"), J(ids(r)));
  check("10 a requested id that is not in the current entry is absent (a sibling id never matches it)", !ids(r).includes("wikt:independently:adv:deadbeef") && ids(r).length >= 1);
}
reset();
const none = await call("zzzzqqnotaword", "?source=wiktionary");
check("10 provider answers with no entry -> `notFound` (client: stale reference), not an outage", none.notFound === true && !("sourceUnavailable" in none), J(none));

// ---- 9. provider unavailable -------------------------------------------------------------------------------------------------------------------
if (hasCapture("efficiently")) {
  reset(); wiktMode = "http500";
  const r = await call("efficiently", "?source=wiktionary");
  check("9 provider outage -> `sourceUnavailable` (never `notFound`, never Merriam-Webster or another sense)", r.sourceUnavailable === true && !r.entries && calls.mw.length === 0, J(r));
}

// ---- 11-12. ordinary Dictionary search is unchanged and never uses Wiktionary --------------------------------------------------------------------
reset();
const ordinary = await call("count", "");
check("11 ordinary search stays Merriam-Webster-first (MW entries, MW called, same shape)", Array.isArray(ordinary.entries) && ordinary.entries.length > 0 && calls.mw.includes("count") && ordinary.entries.every((e) => e.meanings.every((m) => !m.source)), J(Object.keys(ordinary)));
check("12 ordinary search (flag OFF) does not call Wiktionary", calls.wikt.length === 0, J(calls.wikt));
reset();
const flagOffForm = await call("efficiently", "?form=1");
check("12 the product fallback flag semantics are unchanged: flag OFF, `?form=1` never reaches Wiktionary", calls.wikt.length === 0 && !flagOffForm.meaningAvailability, J(calls));

// ---- ordinary Dictionary search: MW first, Wiktionary only for an MW meaning gap (flag ON), never merged ---------------------------------------
{
  process.env.WORDLY_WIKTAPI_FALLBACK = "1";
  const { clearLexicalFallbackCache } = await import(href("src/lib/dictionary/lexical-lookup.ts"));
  clearLexicalFallbackCache(); reset();
  const mwWord = await call("count", "");
  check("ordinary MW word with the flag ON: MW result, Wiktionary never queried", Array.isArray(mwWord.entries) && !mwWord.meaningAvailability && calls.mw.includes("count") && calls.wikt.length === 0 && mwWord.entries.every((e) => e.meanings.every((m) => !m.source)), J({ keys: Object.keys(mwWord), calls }));
  if (hasCapture("efficiently")) {
    clearLexicalFallbackCache(); reset();
    const gap = await call("efficiently", "");
    check("MW derived / no-independent-meaning word (efficiently): the Wiktionary gap entry, marked, never merged with MW", Array.isArray(gap.entries) && gap.meaningAvailability === "wiktionary-gap" && calls.mw.includes("efficiently") && calls.wikt.length > 0 && gap.entries.every((e) => e.meanings.every((m) => m.source?.provider === "wiktionary")), J({ keys: Object.keys(gap), mw: calls.mw }));
    check("the gap result keeps the deterministic wikt: id and attribution, and carries no MW-only fields (wordFamily)", ids(gap).includes(EFF) && !("wordFamily" in gap) && gap.entries.every((e) => e.meanings.every((m) => m.source.license === "CC BY-SA 4.0")), J(ids(gap)));
    check("a different word of the same class (independently) behaves identically (no word-specific path)", !hasCapture("independently") || ids(await call("independently", "")).includes("wikt:independently:adv:0506322a"));
    clearLexicalFallbackCache(); reset(); wiktMode = "http500";
    const failed = await call("efficiently", "");
    check("fallback failure is distinct from no-result: the MW answer plus fallbackUnavailable, no entries", failed.fallbackUnavailable === true && failed.notFound === true && !failed.entries, J(failed));
  } else { skipped++; console.log("SKIP  ordinary efficiently (capture not present locally)"); }
  clearLexicalFallbackCache(); reset();
  const truly = await call("zzzzqqnotaword", "");
  check("a true no-result stays the normal no-result (no fallbackUnavailable)", truly.notFound === true && !truly.entries && !("fallbackUnavailable" in truly), J(truly));
  delete process.env.WORDLY_WIKTAPI_FALLBACK; clearLexicalFallbackCache(); reset();
  const off = await call("efficiently", "");
  check("flag OFF (default): ordinary search is exactly the MW answer, Wiktionary never queried", !off.entries && !off.fallbackUnavailable && calls.wikt.length === 0, J({ keys: Object.keys(off), calls }));
}

// ---- 7-8. navigation stays internal and exact ---------------------------------------------------------------------------------------------------
{
  const w = (id) => ({ id, word: "x", partOfSpeech: "adverb", definition: "d", example: "enc", dateAdded: "d", source: { provider: "wiktionary", entry: "x", url: "https://en.wiktionary.org/wiki/x", license: "CC BY-SA 4.0", licenseUrl: "l" } });
  const m = { id: "mw:x:adverb:1", word: "x", partOfSpeech: "adverb", definition: "d", example: "enc", dateAdded: "d" };
  const mixed = groupDictionaryLinks({ word: "x", meanings: [m, w("wikt:x:adv:aa")] });
  check("7 mixed MW/Wikt group: every exact meaning opens internally by its own provider id", mixed.meaningRoutes["mw:x:adverb:1"]?.meaning === "mw:x:adverb:1" && mixed.meaningRoutes["wikt:x:adv:aa"]?.meaning === "wikt:x:adv:aa" && !J(mixed).includes("wiktionary.org"), J(mixed));
  const sub = groupDictionaryLinks({ word: "substantial", meanings: [w("wikt:substantial:adv:zz")] });
  check("8 saved Wikt `substantial` routes to its exact internal id", sub.heading.meaning === "wikt:substantial:adv:zz", J(sub));
}

// ---- 3, 5-6, 8-10, 12: the client wiring (source checks) ---------------------------------------------------------------------------------------
const dict = read("src/app/dictionary/page.tsx");
const api = read("src/components/dictionary/api-entry.tsx");
const rec = read("src/components/dictionary/saved-source-recovery.tsx");
const lines = (text) => text.split("\n").filter((l) => !l.trim().startsWith("*") && !l.trim().startsWith("/**") && !l.trim().startsWith("//")).join("\n");
check("saved-source-meaning.tsx is gone (no second competing normal render path)", !existsSync(resolve(ROOT, "src/components/dictionary/saved-source-meaning.tsx")) && !dict.includes("SavedSourceMeaning"));
check("3 the exact Wikt route renders the normal ApiEntry from the hydrated entries, selecting the requested exact meaning", dict.includes("wiktHasExact ? (") && dict.includes("entries={wiktEntries}") && dict.includes("selectedMeaningId={meaningId}"));
check("8 the exact Wikt route takes precedence over the `substantial` fixture and the ordinary lookup (isFixture false, no MW fetch effect, own cache)", dict.includes('meaningId.startsWith("wikt:")') && dict.includes("const isFixture = !wiktExact && key ===") && dict.includes("if (!key || isFixture || wiktExact || entryCache.has(key) || wiktGapCache.has(key)) return;") && dict.includes("!isFixture && !wiktExact ? entryCache.get(key)") && dict.includes("wiktEntryCache"));
check("hard reload of a Wikt exact route starts only the source-specific fetch (`?source=wiktionary`)", dict.includes("?source=wiktionary") && dict.indexOf("?source=wiktionary") > dict.indexOf("wiktExact || entryCache.has(key) || wiktGapCache.has(key)"));
check("the hydrated exact id must exist before it is rendered as that sense; a missing id is the stale state, never a sibling", dict.includes("meaning.id === meaningId") && dict.includes('state="stale"') && dict.includes('state="unavailable"') && dict.includes("onRetry"));
check("9/10 the recovery states are explicit, keep the saved definition + attribution and are not the normal entry", rec.includes("couldn’t be loaded right now") && rec.includes("no longer matches this saved meaning") && rec.includes("item.definition") && rec.includes("<SourceNote source={item.source}") && rec.includes('role="status"'));
check("6 the saved encounter sentence is never a Dictionary source example (recovery never reads item.example; ApiEntry shows only DictionaryMeaning.examples)", !lines(rec).includes(".example") && api.includes("const example = meaning.examples[0];") && !lines(api).includes("item.example"));
check("4 ApiEntry renders the existing SourceNote for meanings with a source (nothing for MW)", api.includes("<SourceNote source={meaning.source}"));
check("5 Add from a source-backed ApiEntry preserves `source` in the SavedWordItem, and `Added` follows the exact id", api.includes("...(meaning.source ? { source: meaning.source } : {})") && api.includes("isAdded={savedIds.has(id)}"));
check("11 ordinary search wiring is unchanged: MW fetch, fixture, not-found and error branches, same search bar", dict.includes("fetch(`/api/dictionary/${encodeURIComponent(key)}`") && dict.includes("requestedMeaningUnavailable") && dict.includes("No dictionary entry found for") && dict.includes("Couldn&apos;t load this word right now.") && dict.includes("<SearchBar key={word}"));
check("12 the only Wiktionary request in the page is the exact-route effect, which returns early unless the route carries `meaning=wikt:...`", dict.split("source=wiktionary").length === 2 && dict.includes("if (!key || !wiktExact || wiktEntryCache.has(key)) return;"));

console.log(`\nwikt-hydration: ${pass} passed, ${fail} failed, ${skipped} skipped`);
process.exit(fail === 0 ? 0 : 1);
