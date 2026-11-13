// Deterministic checks for the MW -> WiktApi lexical fallback (src/lib/dictionary/lexical-lookup.ts).
//
//   npm run test:fallback
//
// - Merriam-Webster runs through the PRODUCTION lookup on the existing, read-only captured responses in
//   benchmarks/lexical/mw-raw.json. Nothing is captured, nothing is written, no network is used.
// - WiktApi is stubbed at the fetch boundary. Logic tests use small stubs shaped like the real schema, with
//   placeholder glosses (not provider text). A final section replays the LOCAL captured responses in
//   spikes/wiktapi/raw (git-ignored) when they exist, and is skipped when they do not.
import { existsSync, readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
delete process.env.ANTHROPIC_API_KEY; // no AI
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";
delete process.env.WORDLY_WIKTAPI_FALLBACK;

// AbortSignal.timeout uses an unref'd timer; a real fetch keeps the loop alive, the hanging stub does not.
setInterval(() => {}, 1000);

// --- fetch stub: MW from the read-only fixture; WiktApi from a scenario -----------------------------
const mwFixture = JSON.parse(readFileSync(resolve(ROOT, "benchmarks/lexical/mw-raw.json"), "utf8"));
const calls = { mw: [], wikt: [] };
let wiktMode = "ok"; // ok | hang | http500
let wiktSource = () => undefined;
const hang = (init) => new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "TimeoutError" }))));

globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (u.includes("dictionaryapi.com/api/v3/references/learners/json/")) {
    const key = decodeURIComponent(u.split("/json/")[1].split("?")[0]).toLowerCase();
    calls.mw.push(key);
    if (!(key in mwFixture)) throw new Error(`No captured Merriam-Webster response for "${key}" (this check never captures).`);
    return new Response(JSON.stringify(mwFixture[key]), { status: 200 });
  }
  if (u.includes("api.wiktapi.dev/v1/en/word/")) {
    const parts = decodeURIComponent(u.split("/word/")[1]).split("/");
    calls.wikt.push(`${parts[0]}|${parts[1] === "definitions" ? "definitions" : "full"}`);
    if (wiktMode === "hang") return hang(init);
    if (wiktMode === "http500") return new Response("error", { status: 500 });
    const answer = wiktSource(parts[0], parts[1] === "definitions" ? "definitions" : "full");
    if (!answer) throw new Error(`The test stub has no data for "${parts[0]}".`);
    return new Response(JSON.stringify(answer.body), { status: answer.status });
  }
  return new Response("[]", { status: 200 });
};
const wiktWords = () => [...new Set(calls.wikt.map((c) => c.split("|")[0]))];
const reset = () => { calls.mw.length = 0; calls.wikt.length = 0; wiktMode = "ok"; clearLexicalFallbackCache(); };

const { lookupLexicalCandidates, clearLexicalFallbackCache, isWiktApiFallbackEnabled, WIKTAPI_FALLBACK_FLAG } = await import(pathToFileURL(resolve(ROOT, "src/lib/dictionary/lexical-lookup.ts")).href);

// --- schema-shaped stubs (placeholder glosses, not provider text) ---------------------------------------
const entry = (pos, glosses, extra = {}) => ({ pos, lang_code: extra.lang ?? "en", senses: glosses.map((g) => ({ glosses: [g], tags: extra.tags ?? [], examples: extra.examples ?? [] })) });
const defsBody = (word, ...entries) => ({ status: 200, body: { word, edition: "en", definitions: entries } });
const fullBody = (word, entries) => ({ status: 200, body: { word, edition: "en", entries } });
const NOT_FOUND = { status: 404, body: { error: true, status: 404 } };
const table = {
  availability: { definitions: defsBody("availability", entry("noun", ["STUB gloss: the state of being available."], { examples: [{ text: "Stub example sentence.", type: "example" }] })), full: fullBody("availability", [{ senses: [{ glosses: ["STUB gloss: the state of being available."] }], forms: [{ form: "availabilities" }] }]) },
  chatbot: { definitions: defsBody("chatbot", entry("noun", ["STUB gloss: a program that talks with users."], { tags: ["Internet"] }), entry("noun", ["chatbot"], { lang: "es" }), entry("noun", ["chatbot"], { lang: "nl" })), full: fullBody("chatbot", [{ senses: [{ glosses: ["STUB gloss: a program that talks with users."] }] }, { senses: [{ glosses: ["chatbot"] }] }, { senses: [{ glosses: ["chatbot"] }] }]) },
  "green space": { definitions: defsBody("green space", entry("noun", ["STUB: alternative form of greenspace."], { tags: ["alt-of", "alternative"] })), full: fullBody("green space", [{ senses: [{ glosses: ["STUB: alternative form of greenspace."], alt_of: [{ word: "greenspace" }] }], forms: [{ form: "green spaces" }] }]) },
  greenspace: { definitions: defsBody("greenspace", entry("noun", ["STUB gloss: open land with grass or trees in a city."])), full: fullBody("greenspace", [{ senses: [{ glosses: ["STUB gloss: open land with grass or trees in a city."] }], forms: [{ form: "greenspaces" }, { form: "green space", tags: ["alternative"] }] }]) },
  "foo bar": { definitions: defsBody("foo bar", entry("noun", ["STUB: alternative form of foobar."], { tags: ["alt-of", "alternative"] })), full: fullBody("foo bar", [{ senses: [{ glosses: ["STUB: alternative form of foobar."], alt_of: [{ word: "foobar" }] }] }]) },
  foobar: { definitions: defsBody("foobar", entry("noun", ["STUB gloss: a placeholder used in examples."])), full: fullBody("foobar", [{ senses: [{ glosses: ["STUB gloss: a placeholder used in examples."] }], forms: [{ form: "foobars" }] }]) },
  "heat island": { definitions: defsBody("heat island", entry("noun", ["STUB gloss: an area hotter than its surroundings.", "STUB: ellipsis of urban heat island."])), full: fullBody("heat island", [{ senses: [{ glosses: ["STUB gloss: an area hotter than its surroundings."] }, { glosses: ["STUB: ellipsis of urban heat island."], alt_of: [{ word: "urban heat island" }] }] }]) },
  "urban heat island": { definitions: NOT_FOUND, full: NOT_FOUND },
  oldword: { definitions: defsBody("oldword", { pos: "adj", lang_code: "en", senses: [{ glosses: ["STUB gloss: an obsolete meaning."], tags: ["obsolete"] }, { glosses: ["STUB gloss: an archaic meaning."], tags: ["archaic"] }, { glosses: ["STUB gloss: the current meaning."], tags: [] }, { glosses: ["tiny"], tags: [] }] }), full: fullBody("oldword", [{ senses: [] }]) },
};
const stubSource = (word, endpoint) => table[word]?.[endpoint];
const mwMiss = async (q) => ({ notFound: true, word: q, suggestions: [] });

let passes = 0, failures = 0;
const check = (name, ok, detail = "") => { if (ok) passes++; else failures++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + detail}`); };

// ---- 1. flag OFF: existing behaviour, WiktApi never called ------------------------------------------------
reset(); wiktSource = stubSource;
check("flag is OFF by default", isWiktApiFallbackEnabled() === false && WIKTAPI_FALLBACK_FLAG === "WORDLY_WIKTAPI_FALLBACK");
let r = await lookupLexicalCandidates("chatbot");
check("1 OFF + MW miss: safe no-result, fallback disabled, WiktApi never called", r.status === "no-result" && r.trace.mw === "not-found" && r.trace.fallback === "disabled" && calls.wikt.length === 0, JSON.stringify(r.trace));
r = await lookupLexicalCandidates("availability");
check("1 OFF + MW undefined run-on: still no WiktApi call", r.status === "no-result" && r.trace.mw === "undefined-run-on" && calls.wikt.length === 0);

// ---- 2. flag ON + MW success: MW wins, WiktApi never called ---------------------------------------------
process.env.WORDLY_WIKTAPI_FALLBACK = "1";
check("flag ON is read from the server env", isWiktApiFallbackEnabled() === true);
for (const word of ["revenue", "rather than", "limited"]) {
  reset(); wiktSource = stubSource;
  r = await lookupLexicalCandidates(word);
  check(`2 ON + MW success "${word}": MW candidates, existing mw: ids kept, WiktApi never called`, r.status === "found" && r.provider === "merriam-webster" && r.candidates.every((c) => c.provider === "merriam-webster" && c.sourceSenseId?.startsWith("mw:")) && r.trace.fallback === "not-needed" && calls.wikt.length === 0, JSON.stringify([r.status, r.provider, r.trace]));
}
reset(); wiktSource = stubSource;
r = await lookupLexicalCandidates("rather than");
check(`2 MW defined run-on keeps its own entry and ids ("rather than")`, r.candidates.map((c) => c.sourceSenseId).join() === "mw:rather-than:phrase:1,mw:rather-than:phrase:2" && r.candidates.every((c) => c.headword === "rather than" && c.partOfSpeech === "phrase"), r.candidates.map((c) => c.sourceSenseId).join());

// ---- 3. + 4. MW undefined run-on / MW miss: eligible for fallback ---------------------------------------
reset(); wiktSource = stubSource;
r = await lookupLexicalCandidates("availability");
check("3 ON + MW undefined run-on (availability): fallback attempted", r.trace.mw === "undefined-run-on" && r.trace.fallback === "attempted" && wiktWords().includes("availability"), JSON.stringify(r.trace));
reset(); wiktSource = stubSource;
r = await lookupLexicalCandidates("chatbot");
check("4 ON + MW miss (chatbot): fallback attempted, English senses only", r.status === "found" && r.provider === "wiktionary" && r.trace.mw === "not-found" && r.candidates.length === 1 && r.candidates[0].partOfSpeech === "noun", JSON.stringify(r.candidates.map((c) => c.partOfSpeech)));

// ---- 5. normalised candidate + provenance ---------------------------------------------------------------
reset(); wiktSource = stubSource;
r = await lookupLexicalCandidates("availability");
const c = r.candidates?.[0];
check("5 candidate is normalised with explicit provider, headword, POS, gloss, example", Boolean(c) && c.provider === "wiktionary" && c.surfaceForm === "availability" && c.headword === "availability" && c.partOfSpeech === "noun" && c.definition.startsWith("STUB gloss") && c.example === "Stub example sentence." && c.sourceSenseId === undefined, JSON.stringify(c));
check("5 provenance keeps source, constructible URL and license; no id is invented", c?.provenance.source.includes("Wiktionary") && c.provenance.url === "https://en.wiktionary.org/wiki/availability" && c.provenance.license === "CC BY-SA 4.0 and GFDL");

// ---- 6. verified alternative form ----------------------------------------------------------------------
reset(); wiktSource = stubSource;
r = await lookupLexicalCandidates("green space");
check(`6 verified alternative form ("green space" -> "greenspace"): followed one hop, query kept as surface form`, r.status === "found" && r.candidates.every((x) => x.surfaceForm === "green space" && x.headword === "greenspace" && x.relationship?.kind === "alt-of" && x.relationship.verified === true) && r.candidates[0].provenance.url.endsWith("/greenspace"), JSON.stringify(r.candidates?.map((x) => [x.surfaceForm, x.headword])));
reset(); wiktSource = stubSource;
r = await lookupLexicalCandidates("foo bar", { mwLookup: mwMiss });
check(`6 a link the target does not confirm is NOT followed: safe no-result`, r.status === "no-result" && wiktWords().includes("foobar"), JSON.stringify([r.status, wiktWords()]));

// ---- 7. exact phrase with no provider entry: no shortening ------------------------------------------------
reset(); wiktSource = stubSource;
r = await lookupLexicalCandidates("urban heat island");
check(`7 exact phrase without an entry: safe no-result, and "heat island" is never requested`, r.status === "no-result" && wiktWords().join() === "urban heat island", JSON.stringify(wiktWords()));
reset(); wiktSource = stubSource;
r = await lookupLexicalCandidates("heat island");
check(`7 "heat island": its real sense is kept; the ellipsis pointer to the missing "urban heat island" yields nothing`, r.status === "found" && r.candidates.length === 1 && r.candidates[0].definition.startsWith("STUB gloss"), JSON.stringify(r.candidates?.map((x) => x.definition)));

// ---- 8. timeout and provider failure are distinct from "no result" ----------------------------------------
reset(); wiktSource = stubSource; wiktMode = "hang";
const started = Date.now();
r = await lookupLexicalCandidates("chatbot", { wiktTimeoutMs: 40 });
check("8 timeout: distinct fallback-failed state (not a no-result), returned promptly", r.status === "fallback-failed" && r.reason === "timeout" && Date.now() - started < 2000, JSON.stringify([r.status, r.reason]));
reset(); wiktSource = stubSource; wiktMode = "http500";
r = await lookupLexicalCandidates("chatbot");
check("8 provider outage (HTTP 500): fallback-failed 'unavailable', not a no-result", r.status === "fallback-failed" && r.reason === "unavailable");

// ---- 9. cache ------------------------------------------------------------------------------------------------
reset(); wiktSource = stubSource;
await lookupLexicalCandidates("availability");
const requestsAfterFirst = calls.wikt.length;
r = await lookupLexicalCandidates(" Availability ");
check("9 repeated lookup is served from the cache (no new WiktApi request; key ignores case and spacing)", r.trace.cache === "hit" && calls.wikt.length === requestsAfterFirst && r.status === "found", JSON.stringify([r.trace, calls.wikt.length, requestsAfterFirst]));
reset(); wiktSource = stubSource;
await lookupLexicalCandidates("urban heat island");
const afterMiss = calls.wikt.length;
r = await lookupLexicalCandidates("urban heat island");
check("9 a definitive 'no entry' answer is cached too", r.trace.cache === "hit" && calls.wikt.length === afterMiss);
reset(); wiktSource = stubSource; wiktMode = "hang";
await lookupLexicalCandidates("availability", { wiktTimeoutMs: 40 });
wiktMode = "ok";
const retryStart = calls.wikt.length;
r = await lookupLexicalCandidates("availability");
check("9 a failure is NOT cached: the next lookup asks the provider again and succeeds", r.status === "found" && r.trace.cache === "miss" && calls.wikt.length > retryStart, JSON.stringify([r.status, r.trace]));

// ---- 10. normalisation rules ----------------------------------------------------------------------------------
reset(); wiktSource = stubSource;
r = await lookupLexicalCandidates("oldword", { mwLookup: mwMiss });
check("10 obsolete and archaic senses and a too-short gloss are dropped; the current sense stays", r.status === "found" && r.candidates.length === 1 && r.candidates[0].definition.includes("current meaning"), JSON.stringify(r.candidates?.map((x) => x.definition)));

// ---- 11. replay of the LOCAL captured real responses (skipped when absent) ---------------------------------------
const RAW = resolve(ROOT, "spikes/wiktapi/raw");
if (existsSync(resolve(RAW, "availability.definitions.json"))) {
  const slug = (w) => w.split(" ").join("_");
  wiktSource = (word, endpoint) => { const f = resolve(RAW, `${slug(word)}.${endpoint}.json`); if (!existsSync(f)) return undefined; const { status, body } = JSON.parse(readFileSync(f, "utf8")); return { status, body }; };
  const real = async (q) => { reset(); wiktSource = wiktSource; return lookupLexicalCandidates(q); };
  const a = await real("availability");
  check("11 real capture: availability -> noun candidates with provenance", a.status === "found" && a.provider === "wiktionary" && a.candidates.every((x) => x.partOfSpeech === "noun" && x.provenance.url));
  const ch = await real("chatbot");
  check("11 real capture: chatbot -> English noun only (other languages removed)", ch.status === "found" && ch.candidates.length === 1 && ch.candidates[0].partOfSpeech === "noun");
  const gs = await real("green space");
  check("11 real capture: green space -> verified alt-of to greenspace", gs.status === "found" && gs.candidates.every((x) => x.headword === "greenspace" && x.relationship?.verified === true));
  const uhi = await real("urban heat island");
  check("11 real capture: urban heat island -> safe no-result, no phrase shortening", uhi.status === "no-result" && wiktWords().join() === "urban heat island");
} else {
  console.log("SKIP  11 real-capture replay (spikes/wiktapi/raw is local-only and not present)");
}

// ---- 12. scope: no learner-facing wiring, flag not exposed --------------------------------------------------------
import { readdirSync, statSync } from "node:fs";
const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = resolve(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const sources = walk(resolve(ROOT, "src")).filter((p) => /\.(ts|tsx)$/.test(p));
const NEW = ["lexical-lookup", "lexical-candidate", "dictionary/wiktionary"];
const importers = sources.filter((p) => !/lib[\\/]dictionary[\\/](lexical-lookup|lexical-candidate|wiktionary|fallback-wiktionary)\.ts$/.test(p) && NEW.some((n) => readFileSync(p, "utf8").includes(n)));
check("12 only the server Dictionary API route imports the new modules (Reading meaning availability POC); no component, page or Reading/Practice module does", importers.length === 1 && /app[\\/]api[\\/]dictionary[\\/]\[word\][\\/]route\.ts$/.test(importers[0]), importers.join());
const flagUsers = sources.filter((p) => readFileSync(p, "utf8").includes("WORDLY_WIKTAPI_FALLBACK"));
check("12 the flag is read only in the server lookup module and has no NEXT_PUBLIC prefix", flagUsers.length === 1 && /lexical-lookup\.ts$/.test(flagUsers[0]) && !readFileSync(flagUsers[0], "utf8").includes("NEXT_PUBLIC_WORDLY"), flagUsers.join());

delete process.env.WORDLY_WIKTAPI_FALLBACK;
console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures > 0 ? 1 : 0);
