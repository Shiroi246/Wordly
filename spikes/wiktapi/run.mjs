// WiktApi spike runner. Offline and deterministic: MW from benchmarks/lexical/mw-raw.json (real captured
// responses, through the production lookup), WiktApi from spikes/wiktapi/raw (real captured responses).
//
//   node spikes/wiktapi/run.mjs              run the five cases, the exact-phrase case and the two controls
//   node spikes/wiktapi/run.mjs --record-mw  capture any MW word the spike needs but the fixture lacks (live MW call)
//
// Exit code 1 if a routing invariant fails.
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes("--record-mw");

// --- MW through the production lookup, on captured real responses ---------------------------------
const { createMwOffline } = await import("./mw-offline.mjs");
const mwOffline = await createMwOffline({ record });

// --- WiktApi from captured real responses; every call is counted ---------------------------------
const slug = (w) => w.trim().toLowerCase().split(" ").join("_");
const wiktCalls = [];
const wiktFetch = async (word) => {
  wiktCalls.push(word);
  const read = (endpoint) => {
    const file = resolve(DIR, "raw", `${slug(word)}.${endpoint}.json`);
    if (!existsSync(file)) throw new Error(`No captured WiktApi response for "${word}" (${endpoint}). Capture it with: node spikes/wiktapi/capture.mjs "${word}"`);
    const { status, body } = JSON.parse(readFileSync(file, "utf8"));
    return { status, body };
  };
  return { definitions: read("definitions"), full: read("full") };
};

const { routeLookup } = await import("./route.mjs");
const { CASES, EXACT_PHRASE_CASES, CONTROLS } = await import("./cases.mjs");

const mwLookup = mwOffline.mwLookup;
let invariantFailures = 0;
const invariant = (name, ok, detail = "") => { if (!ok) invariantFailures++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + detail}`); };

const rows = [];
async function evaluate(testCase) {
  const before = wiktCalls.length;
  const result = await routeLookup(testCase.surface, { mwLookup, wiktFetch, context: testCase.context });
  const wiktRequests = wiktCalls.length - before;
  const match = result.wikt?.usable.find((c) => testCase.pattern.test(c.gloss));
  rows.push({ testCase, result, match, wiktRequests });
  return { result, match, wiktRequests };
}

console.log("=== Five MW-gap cases (+ exact passage phrase) ===\n");
for (const testCase of [...CASES, ...EXACT_PHRASE_CASES]) {
  const { result, match } = await evaluate(testCase);
  console.log(`## ${testCase.surface}   [${result.verdict}]`);
  console.log(`   context: ${testCase.context.slice(0, 110)}`);
  console.log(`   MW: ${result.mw.usable ? "usable" : "NOT usable"} — ${result.mw.reason}`);
  if (result.wikt) {
    console.log(`   WiktApi: ${result.wikt.status}; other-language entries dropped: ${result.wikt.otherLanguageEntries}${result.wikt.notes.length ? "; " + result.wikt.notes.join("; ") : ""}`);
    for (const c of result.wikt.usable) console.log(`     KEEP   ${String(c.pos).padEnd(10)} ${c.headword !== c.queried ? `[${c.queried} -> ${c.headword}] ` : ""}${c.gloss.slice(0, 95)}  tags=${JSON.stringify(c.tags)} ex=${c.examples.length}`);
    for (const c of result.wikt.rejected) console.log(`     ${c.verdict.toUpperCase().padEnd(6)} ${String(c.pos).padEnd(10)} ${c.gloss.slice(0, 80)}  <- ${c.reasons.join("; ")}`);
  }
  console.log(`   expected: "${testCase.expected}" (${testCase.expectedPos})  =>  EXPECTED_SENSE_PRESENT: ${match ? "YES" : "NO"}${match ? `  POS ${match.pos === testCase.expectedPos ? "correct" : "WRONG (" + match.pos + ")"}` : ""}\n`);
}

console.log("=== Controls (must stop at MW) ===\n");
for (const control of CONTROLS) {
  const { result, wiktRequests } = await evaluate(control);
  console.log(`## ${control.surface}   [${result.verdict}]  MW: ${result.mw.reason}; WiktApi requests made by the routing: ${wiktRequests}`);
  invariant(`control "${control.surface}": routing stops at MW and makes no WiktApi request`, result.provider === "mw" && wiktRequests === 0, JSON.stringify({ provider: result.provider, wiktRequests }));
}

// --- invariants on the five cases -----------------------------------------------------------------
const byName = Object.fromEntries(rows.map((r) => [r.testCase.surface, r]));
console.log("\n=== Invariants ===\n");
invariant(`"availability": MW undefined run-on counts as no independent meaning, so the fallback runs`, /undefined run-on \(uro\)/.test(byName.availability.result.mw.reason) && byName.availability.wiktRequests > 0);
invariant(`"environmental": same, and the computing noun sense is rejected because the context does not support the domain`, /undefined run-on/.test(byName.environmental.result.mw.reason) && byName.environmental.result.wikt.rejected.some((c) => c.pos === "noun" && /domain-specific/.test(c.reasons.join())));
invariant(`"chatbot": other-language entries (es, nl, pt) are dropped`, byName.chatbot.result.wikt.otherLanguageEntries === 3 && byName.chatbot.result.wikt.usable.every((c) => c.pos === "noun"));
invariant(`"green space": resolved only through a structured alt_of link, verified in both directions`, byName["green space"].result.wikt.usable.length > 0 && byName["green space"].result.wikt.usable.every((c) => c.relationship?.structured && c.relationship.reciprocal && c.headword === "greenspace"));
invariant(`"heat island": the ellipsis pointer to "urban heat island" is rejected (the target has no entry); the real sense is kept`, byName["heat island"].result.wikt.rejected.some((c) => c.pointer?.targets.includes("urban heat island")) && byName["heat island"].result.wikt.usable.length === 1);
invariant(`"urban heat island" (the passage's exact phrase): safe no-result`, byName["urban heat island"].result.verdict === "NO_USABLE_FALLBACK");
const sources = ["route.mjs", "normalize.mjs"].map((f) => readFileSync(resolve(DIR, f), "utf8").toLowerCase()).join(" ");
const caseWords = [...CASES, ...EXACT_PHRASE_CASES, ...CONTROLS].flatMap((c) => c.surface.split(" ")).filter((w) => w.length > 3);
invariant(`no word-specific code: none of the tested words appears in the routing or normalising source`, caseWords.every((w) => !sources.includes(w)), caseWords.filter((w) => sources.includes(w)).join());

// --- the filter against real archaic / obsolete / informal / "now rare" labels ---------------------
if (existsSync(resolve(DIR, "raw/naughty.definitions.json"))) {
  const { normalizeWiktionary } = await import("./normalize.mjs");
  const naughty = normalizeWiktionary({ query: "naughty", context: "The child was naughty and refused to share.", ...(await wiktFetch("naughty")) });
  console.log("\n=== Filter check on real labels: naughty (adjective) ===");
  for (const c of naughty.candidates) console.log(`  ${c.verdict.toUpperCase().padEnd(12)} ${c.gloss.slice(0, 62).padEnd(62)} tags=${JSON.stringify(c.tags)} qualifiers=${JSON.stringify(c.qualifiers)} ${c.reasons.length ? "<- " + c.reasons.join("; ") : ""}`);
  const by = (needle) => naughty.candidates.find((c) => c.gloss.includes(needle));
  invariant(`archaic sense rejected from the structured tag`, by("Evil, wicked").verdict === "reject");
  invariant(`obsolete sense rejected from the structured tag`, by("worthless, substandard").verdict === "reject");
  invariant(`informal sense kept (a register, not an error)`, by("Decadent").verdict === "keep");
  invariant(`"now rare" is visible only in the raw gloss qualifier, not in the tags`, by("Evil, wicked").qualifiers.includes("now rare") && !by("Evil, wicked").tags.includes("rare"));
}

mwOffline.flush();
process.exit(invariantFailures > 0 ? 1 : 0);
