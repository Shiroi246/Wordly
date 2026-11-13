// Reading Meaning Availability POC: generic MW-gap lexical fallback, through the PRODUCTION Reading form route.
//
//   npm run test:availability
//
// The Reading's `GET /api/dictionary/:word?form=1` is run for real. Merriam-Webster comes from read-only captured
// responses (no network, nothing captured); WiktApi comes from the LOCAL, git-ignored real captures in
// spikes/wiktapi/raw (cases are SKIPPED, and counted as skipped, when a capture is absent) plus small stubs for the
// logic cases. The frozen spike benchmark (spikes/wiktapi/manifest.json + judgements.json) supplies the gap set and the
// human judgement of which kept candidate carries the expected concept; neither file is edited here.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
// The production route imports a generated .json (Next handles it); give plain Node the same ability, for this script only.
register("data:text/javascript," + encodeURIComponent("import { readFileSync } from \"node:fs\"; import { fileURLToPath } from \"node:url\"; export async function load(url, context, next) { if (url.startsWith(\"file:\") && url.endsWith(\".json\")) return { format: \"json\", source: readFileSync(fileURLToPath(url), \"utf8\"), shortCircuit: true }; return next(url, context); }"));
delete process.env.ANTHROPIC_API_KEY; // no AI: Vietnamese enrichment is a separate, already-tested boundary
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";
delete process.env.WORDLY_WIKTAPI_FALLBACK;
setInterval(() => {}, 1000); // keeps the loop alive past a hanging stub (AbortSignal.timeout timers are unref'd)

const readJson = (path) => { try { return JSON.parse(readFileSync(resolve(ROOT, path), "utf8")); } catch { return {}; } };
const mwFixture = Object.assign({}, ...["benchmarks/lexical/mw-raw.json", "benchmarks/lexical/mw-units.json", "benchmarks/semantic-target/mw-captures.json", "benchmarks/context-support/mw-captures.json", "benchmarks/semantic-safety/mw-captures.json"].map(readJson));
const RAW = resolve(ROOT, "spikes/wiktapi/raw");
const slug = (w) => w.trim().toLowerCase().split(" ").join("_");

const calls = { mw: [], wikt: [] };
let wiktMode = "ok"; // ok | hang | http500
let stubs = {};
const hang = (init) => new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "TimeoutError" }))));
globalThis.fetch = async (url, init) => {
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
    if (wiktMode === "hang") return hang(init);
    if (wiktMode === "http500") return new Response("error", { status: 500 });
    const stub = stubs[parts[0]]?.[endpoint];
    if (stub) return new Response(JSON.stringify(stub.body), { status: stub.status });
    const file = resolve(RAW, `${slug(parts[0])}.${endpoint}.json`);
    if (existsSync(file)) { const { status, body } = JSON.parse(readFileSync(file, "utf8")); return new Response(JSON.stringify(body), { status }); }
    return new Response(JSON.stringify({ error: true }), { status: 404 }); // the provider has no entry
  }
  return new Response("[]", { status: 200 });
};

const href = (path) => pathToFileURL(resolve(ROOT, path)).href;
const { GET } = await import(href("src/app/api/dictionary/[word]/route.ts"));
const { clearLexicalFallbackCache } = await import(href("src/lib/dictionary/lexical-lookup.ts"));
const { outcomeFor } = await import(href("src/components/prototype/use-contextual-sense.ts"));
const cs = await import(href("src/lib/reading/context-sense.ts"));
const ses = await import(href("src/lib/reading/session.ts"));
const { wiktionarySenseIds } = await import(href("src/lib/dictionary/fallback-wiktionary.ts"));

const reset = () => { calls.mw.length = 0; calls.wikt.length = 0; wiktMode = "ok"; stubs = {}; clearLexicalFallbackCache(); };
const form = async (word) => (await GET(new Request(`http://localhost/api/dictionary/${encodeURIComponent(word)}?form=1`), { params: Promise.resolve({ word }) })).json();
const hasCapture = (word) => existsSync(resolve(RAW, `${slug(word)}.definitions.json`));
const hashOf = (gloss) => createHash("sha1").update(gloss).digest("hex").slice(0, 8);
const available = (r) => r.meaningAvailability === "wiktionary-gap" && Array.isArray(r.entries) && r.entries.length > 0;

let pass = 0, fail = 0, skipped = 0;
const check = (name, ok, detail = "") => { if (ok) pass++; else { fail++; console.log(`FAIL  ${name}  -> ${detail}`); } };
const skip = (name) => { skipped++; console.log(`SKIP  ${name} (capture not present locally)`); };

const sentenceOf = (surface) => `They discuss the ${surface} of the plan in this sentence.`;
const senseList = (r) => r.entries.flatMap((e) => e.meanings.map((m) => ({ ...m, headword: e.word, pos: e.partOfSpeech })));

// ---- 0. flag OFF (the default): the production route is byte-for-byte the MW answer, no Wiktionary call ----------------
reset();
let r = await form("generative");
check("0 flag OFF: derived run-on keeps the MW answer (no entries, derived kept), WiktApi never called", r.notFound === true && r.derived?.parent?.word && !r.entries && calls.wikt.length === 0, JSON.stringify(r).slice(0, 120));

process.env.WORDLY_WIKTAPI_FALLBACK = "1";

// ---- 1. the frozen MW-gap set (20 cases) through production --------------------------------------------------------
const manifest = readJson("spikes/wiktapi/manifest.json");
const judgements = readJson("spikes/wiktapi/judgements.json");
const gaps = manifest.cases.filter((c) => c.failureClass !== "control");
const controls = manifest.cases.filter((c) => c.failureClass === "control");
const tally = { tested: 0, available: 0, noResult: 0, skipped: 0, judgedMatched: 0, judgedTotal: 0, idChecks: 0, idOk: 0 };
for (const c of gaps) {
  if (!hasCapture(c.surface)) { tally.skipped++; skip(`1 gap "${c.surface}"`); continue; }
  reset();
  r = await form(c.surface);
  tally.tested++;
  const j = judgements[c.id];
  if (available(r)) {
    tally.available++;
    const list = senseList(r);
    // Every candidate: deterministic wikt id, verbatim gloss, attribution, never an MW id.
    for (const m of list) {
      tally.idChecks++;
      const ok = /^wikt:[a-z0-9-]+:[a-z_]+:[0-9a-f]{8}(-\d+)?$/.test(m.id) && m.source?.provider === "wiktionary" && /CC BY-SA/.test(m.source.license) && m.source.url?.startsWith("https://en.wiktionary.org/wiki/") && m.definition.length > 0;
      if (ok) tally.idOk++; else check(`1 "${c.surface}": id/source/definition shape`, false, JSON.stringify(m));
    }
    // The spike's human judgement still holds against production: the judged candidate is among those kept.
    if (j?.match) { tally.judgedTotal++; if (list.some((m) => hashOf(m.definition) === j.match)) tally.judgedMatched++; else check(`1 "${c.surface}": judged expected-concept candidate [${j.match}] is kept by production`, false, list.map((m) => hashOf(m.definition)).join()); }
  } else {
    tally.noResult++;
    check(`1 "${c.surface}": a no-result stays the plain MW answer (notFound, no invented entries)`, r.notFound === true && !r.entries, JSON.stringify(r).slice(0, 100));
    if (j?.match) { tally.judgedTotal++; check(`1 "${c.surface}": judged to have an expected candidate, but production returned none`, false); }
  }
}
console.log(`\nMW-gap set: tested ${tally.tested}/${gaps.length}, skipped ${tally.skipped} | before: 0 with a learner meaning | after: ${tally.available} with a source-grounded meaning, ${tally.noResult} honest no-result`);
console.log(`judged expected concept kept by production: ${tally.judgedMatched}/${tally.judgedTotal} | stable-id/source checks: ${tally.idOk}/${tally.idChecks}`);
check("1 every judged expected-concept candidate is available through production", tally.judgedTotal === tally.judgedMatched, `${tally.judgedMatched}/${tally.judgedTotal}`);

// ---- 2. named generic controls ----------------------------------------------------------------------------------------
if (hasCapture("generative")) {
  reset();
  r = await form("generative");
  const g = senseList(r);
  check("2 generative: a source-grounded, attributed meaning is available (flag ON)", available(r) && g.length > 0 && g.every((m) => m.source?.provider === "wiktionary"), JSON.stringify(r).slice(0, 100));
  check("2 generative: no collapse onto MW (headword is the source's, ids are wikt:)", g.every((m) => m.id.startsWith("wikt:generative:")), g.map((m) => m.id).join());
  const words = cs.sentenceWords("Generative systems produce text.").map((w) => w.toLowerCase());
  const o = outcomeFor(r, { surface: "generative", sentence: "Generative systems produce text.", wordIndex: 0 });
  check("2 generative: NOT `Meaning here` - always the neutral Meanings list, even with one candidate", o?.status === "uncertain" && o.candidates.length === g.length, JSON.stringify(o?.status));
  check("2 generative: candidate order is the source order (resolver ranking not applied)", o.candidates.map((s) => s.id).join() === g.map((m) => m.id).join());
}
for (const word of ["availability", "environmental", "reliability", "affordable", "efficiently", "commuters"]) {
  if (!hasCapture(word)) { skip(`2 ${word}`); continue; }
  reset();
  r = await form(word);
  const list = available(r) ? senseList(r) : [];
  check(`2 ${word}: MW gap now has a source-grounded meaning`, list.length > 0 && list.every((m) => m.id.startsWith("wikt:") && m.source?.provider === "wiktionary"), JSON.stringify(r).slice(0, 100));
  check(`2 ${word}: never resolved as Meaning here`, outcomeFor(r, { surface: word, sentence: sentenceOf(word), wordIndex: 3 })?.status === "uncertain");
}
// A verified inflected form keeps the encountered surface and the canonical headword apart.
if (hasCapture("commuters") && hasCapture("commuter")) {
  reset();
  r = await form("commuters");
  const list = senseList(r);
  const o = outcomeFor(r, { surface: "commuters", sentence: "Many commuters take the train.", wordIndex: 1 });
  check("2 commuters: canonical headword is the source's `commuter`; the surface is not rewritten", list.length > 0 && list.every((m) => m.headword.toLowerCase() === "commuter") && o.candidates.every((s) => s.lemma === "commuter"), list.map((m) => m.headword).join());
}

// ---- 3. a true MW miss ------------------------------------------------------------------------------------------------
if (hasCapture("chatbot")) {
  reset();
  r = await form("chatbot");
  check("3 true MW miss (chatbot): available through the same generic path, English only", available(r) && senseList(r).every((m) => m.id.startsWith("wikt:chatbot:noun:")), JSON.stringify(r).slice(0, 100));
} else skip("3 chatbot");

// ---- 4. fallback no-result stays honest -----------------------------------------------------------------------------------
reset();
r = await form("zzqx not a word");
check("4 free combination, neither source has it: plain notFound, no definition manufactured", r.notFound === true && !r.entries && !r.meaningAvailability, JSON.stringify(r));
if (hasCapture("urban heat island")) {
  reset();
  r = await form("urban heat island");
  check("4 `urban heat island`: provider has no entry -> unchanged MW answer, no phrase shortening", !available(r) && [...new Set(calls.wikt)].join() === "urban heat island", JSON.stringify([r.notFound, calls.wikt]));
}
// An entry whose only senses are pointers/short/obsolete yields no usable meaning: still an honest no-result.
reset();
const entryOf = (pos, glosses, tags = []) => ({ pos, lang_code: "en", senses: glosses.map((g) => ({ glosses: [g], tags })) });
stubs.quuxlike = { definitions: { status: 200, body: { word: "quuxlike", definitions: [entryOf("adj", ["tiny", "STUB: an obsolete meaning of the word."], ["obsolete"])] } }, full: { status: 200, body: { entries: [{ senses: [{ glosses: ["tiny"] }, { glosses: ["STUB: an obsolete meaning of the word."] }] }] } } };
r = await form("quuxlike");
check("4 entry with no usable gloss (short / obsolete only): honest no-result", !available(r) && r.notFound === true && calls.wikt.includes("quuxlike"), JSON.stringify(r).slice(0, 100));

// ---- 5. normal MW lookups bypass the fallback ------------------------------------------------------------------------------
let bypassChecks = 0;
for (const word of ["replacement", "keep", "revenue", "limited", "attractive", "alternative", "large"]) {
  reset();
  r = await form(word);
  bypassChecks++;
  check(`5 MW positive "${word}": MW entries, no marker, zero WiktApi requests (flag ON)`, Array.isArray(r.entries) && r.entries.length > 0 && !r.meaningAvailability && calls.wikt.length === 0, JSON.stringify([r.notFound, calls.wikt]));
}
console.log(`normal-MW bypass checks: ${bypassChecks}`);
// The client outcome for MW data is exactly the resolver's, so `Meaning here` is unchanged.
{
  const sentence = "Please remain seated until the plane stops.";
  // Entries from the resolver benchmark's own frozen MW snapshot (already parsed), the case the resolver auto-resolves.
  r = { entries: readJson("benchmarks/sense/snapshot.json").forms.remain.entries, collocations: [] };
  const direct = cs.resolveContextSenseOutcome({ surface: "remain", sentence, wordIndex: 1, entries: r.entries });
  check("5 context-resolved MW positive: client outcome === resolver outcome (status resolved, unchanged)", direct?.status === "resolved" && JSON.stringify(outcomeFor(r, { surface: "remain", sentence, wordIndex: 1 })) === JSON.stringify(direct), String(direct?.status));
}

// ---- 6. timeout / outage degrade to the existing MW answer ----------------------------------------------------------------
reset(); wiktMode = "hang";
const t0 = Date.now();
{
  // A short deadline for this check only: the route uses the module default (4 s), which would only slow the test.
  const { lookupLexicalCandidatesFromMw } = await import(href("src/lib/dictionary/lexical-lookup.ts"));
  const mwResult = { notFound: true, word: "generative", suggestions: [], derived: { word: "generative", partOfSpeech: "adjective", parent: { word: "generate", partOfSpeech: "verb" } } };
  const out = await lookupLexicalCandidatesFromMw("generative", mwResult, { wiktTimeoutMs: 40 });
  check("6 timeout: distinct fallback-failed state, returned promptly", out.status === "fallback-failed" && out.reason === "timeout" && Date.now() - t0 < 2000, JSON.stringify([out.status, out.reason]));
}
reset(); wiktMode = "http500";
r = await form("generative");
check("6 outage (HTTP 500) through the route: unchanged MW answer (notFound + derived), not an error", r.notFound === true && r.derived && !r.entries && !r.error, JSON.stringify(r).slice(0, 100));
reset();
r = await form("generative");
const firstCalls = calls.wikt.length;
r = await form("generative");
check("6 a repeated lookup is served from the existing cache (no new WiktApi request)", available(r) === hasCapture("generative") && calls.wikt.length === firstCalls, JSON.stringify([calls.wikt.length, firstCalls]));

// ---- 7. identity: same scheme as the bounded subset, deterministic, stable ---------------------------------------------------
reset();
stubs.gapword = {
  definitions: { status: 200, body: { word: "gapword", definitions: [entryOf("adj", ["STUB gloss: first sense of the gap word.", "STUB gloss: second sense of the gap word."])] } },
  full: { status: 200, body: { entries: [{ senses: [{ glosses: ["STUB gloss: first sense of the gap word."] }, { glosses: ["STUB gloss: second sense of the gap word."] }] }] } },
};
const first = senseList(await form("gapword"));
clearLexicalFallbackCache();
const again = senseList(await form("gapword"));
const expected = wiktionarySenseIds({ word: "gapword", pos: "adj", url: "", kaikki: "", forms: [], senses: [{ glosses: ["STUB gloss: first sense of the gap word."] }, { glosses: ["STUB gloss: second sense of the gap word."] }] });
check("7 id = wikt:{headword}:{pos}:{hash(normalised gloss)}, equal to the subset scheme's id for the same gloss", first.length === 2 && [...expected.values()].join() === first.map((m) => m.id).join(), first.map((m) => m.id).join());
check("7 ids are identical across independent lookups (deterministic)", first.map((m) => m.id).join() === again.map((m) => m.id).join());
reset();
stubs.gapword = { definitions: { status: 200, body: { word: "gapword", definitions: [entryOf("adj", ["STUB gloss: second sense of the gap word.", "STUB gloss: first sense of the gap word."])] } }, full: { status: 200, body: { entries: [{ senses: [{ glosses: ["STUB gloss: second sense of the gap word."] }, { glosses: ["STUB gloss: first sense of the gap word."] }] }] } } };
const reversed = senseList(await form("gapword"));
check("7 position is not part of the id (reversed senses keep their ids)", reversed.map((m) => m.id).sort().join() === first.map((m) => m.id).sort().join());
check("7 ids are not `mw:`, and do not depend on the sentence or any contextual interpretation", first.every((m) => !m.id.startsWith("mw:")) );

// ---- 8. save / reload: exact sense, encountered form, sentence and honest origin survive ---------------------------------------
if (hasCapture("generative")) {
  reset();
  r = await form("generative");
  const sentence = "Generative models are changing how people write.";
  const words = cs.sentenceWords(sentence);
  const o = outcomeFor(r, { surface: "generative", sentence, wordIndex: 0 });
  const picked = o.candidates[0];
  const meaning = ses.sessionMeaningFor({ sentence, span: [0, 0] }, picked, o.candidates.filter((s) => s.id !== picked.id), undefined, "learner-selected");
  const saved = ses.savedItemFor(meaning, "2026-01-01T00:00:00.000Z");
  const reloaded = JSON.parse(JSON.stringify(saved));
  check("8 saved fallback sense keeps its deterministic wikt: id, canonical word and verbatim source definition", /^wikt:generative:adj:[0-9a-f]{8}$/.test(reloaded.id) && reloaded.word === "generative" && reloaded.definition === picked.definition, JSON.stringify(reloaded).slice(0, 160));
  check("8 encountered form and sentence survive the save round trip", reloaded.sourceWord === "Generative" && reloaded.example === sentence);
  check("8 origin stays learner-selected (availability is not contextual confidence)", reloaded.senseOrigin === "learner-selected" && ses.isLearnerSelected(reloaded));
  check("8 attribution travels with the saved item", reloaded.source?.provider === "wiktionary" && /CC BY-SA/.test(reloaded.source.license) && reloaded.source.url.startsWith("https://en.wiktionary.org/wiki/"));
} else skip("8 save/reload");

// ---- 9. scope: client code reaches Wiktionary only through the server route -----------------------------------------------------
{
  const { readdirSync, statSync } = await import("node:fs");
  const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = resolve(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
  const sources = walk(resolve(ROOT, "src")).filter((p) => /\.(ts|tsx)$/.test(p));
  const clientImporters = sources.filter((p) => /["']use client["']/.test(readFileSync(p, "utf8").slice(0, 80)) && /lexical-lookup|dictionary\/wiktionary|fallback-wiktionary/.test(readFileSync(p, "utf8")));
  check("9 no client component imports the lexical-lookup / wiktionary modules", clientImporters.length === 0, clientImporters.join());
  const flagUsers = sources.filter((p) => readFileSync(p, "utf8").includes("WORDLY_WIKTAPI_FALLBACK"));
  check("9 the flag is read only in the server lookup module and has no NEXT_PUBLIC prefix", flagUsers.length === 1 && /lexical-lookup\.ts$/.test(flagUsers[0]), flagUsers.join());
}

delete process.env.WORDLY_WIKTAPI_FALLBACK;
console.log(`\n${pass} passed, ${fail} failed, ${skipped} skipped`);
process.exit(fail > 0 ? 1 : 0);
