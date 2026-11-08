// MW-gap coverage + quality benchmark for the WiktApi fallback spike. NOT production code.
//
//   node spikes/wiktapi/benchmark.mjs            metrics + table (needs judgements.json for every gap case)
//   node spikes/wiktapi/benchmark.mjs --review   print every candidate of every gap case, with the short hash that
//                                                judgements.json uses to refer to a candidate
//   node spikes/wiktapi/benchmark.mjs --record-mw capture a missing Merriam-Webster word live (never WiktApi)
//
// Offline and deterministic: MW through the production lookup on captured responses, WiktApi from spikes/wiktapi/raw.
// Exit 0 = every invariant held; 1 = an invariant failed; 2 = incomplete (a gap case has no judgement).
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(DIR, "../..");
const review = process.argv.includes("--review");
const { createMwOffline } = await import("./mw-offline.mjs");
const mwOffline = await createMwOffline({ record: process.argv.includes("--record-mw") });
const { routeLookup, classifyMw } = await import("./route.mjs");

const manifest = JSON.parse(readFileSync(resolve(DIR, "manifest.json"), "utf8"));
const judgementsFile = resolve(DIR, "judgements.json");
const judgements = existsSync(judgementsFile) ? JSON.parse(readFileSync(judgementsFile, "utf8")) : {};
const hashOf = (gloss) => createHash("sha1").update(gloss).digest("hex").slice(0, 8);

// --- WiktApi from captured real responses; every request is counted -------------------------------
const slug = (w) => w.trim().toLowerCase().split(" ").join("_");
let wiktRequests = [];
const wiktFetch = async (word) => {
  wiktRequests.push(word);
  const read = (endpoint) => {
    const file = resolve(DIR, "raw", `${slug(word)}.${endpoint}.json`);
    if (!existsSync(file)) throw new Error(`No captured WiktApi response for "${word}" (${endpoint}). Capture it once with: node spikes/wiktapi/capture.mjs "${word}"`);
    const { status, body } = JSON.parse(readFileSync(file, "utf8"));
    return { status, body };
  };
  return { definitions: read("definitions"), full: read("full") };
};

let failures = 0;
const invariant = (name, ok, detail = "") => { if (!ok) failures++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + detail}`); };

// --- manifest integrity: every context is a verbatim passage sentence ------------------------------
const quoted = /^\s+"((?:[^"\\\n]|\\.)+)",?$/gm;
const corpus = ["src/data/urban-transport.tsx", "src/data/reading-passages.ts"]
  .map((f) => [...readFileSync(resolve(ROOT, f), "utf8").matchAll(quoted)].map((m) => JSON.parse(`"${m[1]}"`)).join(" "))
  .join(" ")
  .split(/\s+/).join(" ");
const unverbatim = manifest.cases.filter((c) => !corpus.includes(c.context.split(/\s+/).join(" ")));
invariant(`manifest: all ${manifest.cases.length} contexts are verbatim passage sentences`, unverbatim.length === 0, unverbatim.map((c) => c.id).join());

// --- run every case through MW -> WiktApi routing ---------------------------------------------------
const results = [];
for (const testCase of manifest.cases) {
  wiktRequests = [];
  const mwResult = await mwOffline.mwLookup(testCase.surface);
  const mwKind = classifyMw(mwResult).usable ? "usable" : mwResult.derived ? "uro" : "not-found";
  const routed = await routeLookup(testCase.surface, { mwLookup: async () => mwResult, wiktFetch, context: testCase.context });
  results.push({ testCase, mwKind, routed, requests: [...wiktRequests] });
}
const gaps = results.filter((r) => r.testCase.failureClass !== "control");
const controls = results.filter((r) => r.testCase.failureClass === "control");

invariant(`manifest: MW status of every case still matches the frozen status (no drift in the current pipeline)`, results.every((r) => r.mwKind === r.testCase.mwStatus), results.filter((r) => r.mwKind !== r.testCase.mwStatus).map((r) => `${r.testCase.id}: ${r.mwKind}`).join());

const category = (c) => (/domain-specific/.test(c.reasons.join()) ? "domain" : /pointer/.test(c.reasons.join()) ? "pointer" : /obsolete|archaic/.test(c.reasons.join()) ? "obsolete/archaic" : "other");

if (review) {
  for (const r of gaps) {
    console.log(`\n## ${r.testCase.id}  [${r.testCase.failureClass}]  MW: ${r.mwKind}   expected: ${r.testCase.expectedPos} — ${r.testCase.expectedConcept}`);
    const w = r.routed.wikt;
    console.log(`   WiktApi: ${w.status}; requests: ${r.requests.join(", ")}; other-language entries dropped: ${w.otherLanguageEntries}${w.notes.length ? "; " + w.notes.join("; ") : ""}`);
    for (const c of w.usable) console.log(`   KEEP   [${hashOf(c.gloss)}] ${String(c.pos).padEnd(10)} ${c.headword !== c.queried ? `(${c.queried} -> ${c.headword}, ${c.relationship.kind}) ` : ""}${c.gloss.slice(0, 120)}  tags=${JSON.stringify(c.tags)}`);
    for (const c of w.rejected) console.log(`   ${c.verdict.toUpperCase().padEnd(6)} [${hashOf(c.gloss)}] ${String(c.pos).padEnd(10)} ${c.gloss.slice(0, 80)}  <- ${c.reasons.join("; ")}`);
  }
  process.exit(0);
}

// --- controls ----------------------------------------------------------------------------------------
console.log("\n=== Controls: MW usable, so WiktApi must never be requested ===");
for (const r of controls) invariant(`control "${r.testCase.surface}": stops at MW, ${r.requests.length} WiktApi requests`, r.routed.provider === "mw" && r.requests.length === 0, JSON.stringify({ provider: r.routed.provider, requests: r.requests }));

// --- judgements: the expected-sense metric is scored from the filtered inventory -------------------
const unjudged = gaps.filter((r) => !judgements[r.testCase.id]);
if (unjudged.length > 0) { console.log(`\nINCOMPLETE: no judgement for ${unjudged.map((r) => r.testCase.id).join(", ")}. Run with --review.`); process.exit(2); }

const rows = gaps.map((r) => {
  const { testCase, routed } = r;
  const wikt = routed.wikt;
  const j = judgements[testCase.id];
  const matched = j.match ? wikt.usable.find((c) => hashOf(c.gloss) === j.match) : null;
  const before = wikt.inventory.queried + wikt.inventory.followed.reduce((n, f) => n + f.senses, 0);
  const rejectedBy = { "obsolete/archaic": 0, domain: 0, pointer: 0, other: 0 };
  for (const c of wikt.rejected) rejectedBy[category(c)]++;
  const posOk = wikt.usable.some((c) => c.pos === testCase.expectedPos);
  const present = Boolean(matched);
  const readability = present ? j.readability : wikt.usable.length > 0 ? "POOR" : "NONE";
  const viaFormOf = matched?.relationship?.kind === "form-of";
  let verdict = "NO_USABLE_FALLBACK";
  if (present && (readability === "GOOD" || readability === "ACCEPTABLE")) verdict = readability === "GOOD" && !viaFormOf ? "USABLE" : "USABLE_WITH_CAUTION";
  const unsafe = wikt.usable.length > 0 && !present; // returned lexical senses, but none carries the needed concept
  return { testCase, wikt, matched, present, posOk, readability, before, after: wikt.usable.length, rejectedBy, verdict, unsafe, viaFormOf, note: j.note, requests: r.requests.length };
});

for (const row of rows) {
  // The matched sense must belong to the expected lexical item. A different headword is accepted only through a
  // structured alternative-form link that the target entry confirms (never a guessed or shortened form).
  if (row.present) {
    const sameItem = row.matched.headword.toLowerCase() === row.testCase.expectedLexicalItem.toLowerCase();
    const verifiedAlternative = row.matched.relationship?.kind === "alt-of" && row.matched.relationship.reciprocal === true;
    invariant(`"${row.testCase.id}": the matched candidate is the expected lexical item (${row.testCase.expectedLexicalItem}${sameItem ? "" : ` via verified alternative form ${row.matched.headword}`})`, sameItem || verifiedAlternative, row.matched.headword);
  }
  const j = judgements[row.testCase.id];
  if (j.match) invariant(`"${row.testCase.id}": judgement still refers to a kept candidate (no capture drift)`, row.present, `hash ${j.match} not among kept candidates`);
}

// --- required table -----------------------------------------------------------------------------------
const mwFailure = (r) => (r.mwKind === "uro" ? `uro of "${r.routed.mw.reason.match(/of "([^"]+)"/)?.[1]}"` : "not found");
console.log("\n=== Results (20 true MW gaps) ===\n");
console.log("| Case | MW failure | WiktApi result | POS | Expected sense present | Readability | Noise (before→after; rejected) | Verdict |");
console.log("|---|---|---|---|---|---|---|---|");
for (const row of rows) {
  const r = gaps.find((g) => g.testCase.id === row.testCase.id);
  const rb = Object.entries(row.rejectedBy).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`).join(", ");
  const found = !row.wikt.found ? "no English entry" : row.after === 0 ? "entry, no usable gloss" : `${row.after} usable${row.matched?.relationship ? `, via ${row.matched.relationship.kind}${row.matched.relationship.reciprocal ? " (verified)" : " (one-way)"}` : ""}`;
  console.log(`| ${row.testCase.surface}${row.testCase.curatedInReading ? " *" : ""} | ${mwFailure(r)} | ${found} | ${row.posOk ? "yes" : "no"} | ${row.present ? "yes" : "NO"} | ${row.readability} | ${row.before}→${row.after}${rb ? "; " + rb : ""}${row.wikt.otherLanguageEntries ? `; ${row.wikt.otherLanguageEntries} other-lang entries` : ""} | ${row.verdict}${row.unsafe ? " (UNSAFE)" : ""} |`);
}
console.log("\n* also curated by hand in the Reading code");

// --- aggregates ---------------------------------------------------------------------------------------
const n = rows.length;
const count = (pred) => rows.filter(pred).length;
const pct = (k, d = n) => `${k}/${d} (${((k / d) * 100).toFixed(0)}%)`;
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const noUsable = rows.filter((r) => r.verdict === "NO_USABLE_FALLBACK");
const total = (key) => rows.filter((r) => r.testCase.failureClass === key);
console.log("\n=== Aggregates ===");
console.log(`true MW gaps:                       ${n}  (A uro ${total("A-uro").length}, B not-found ${total("B-not-found").length}, C compound ${total("C-compound").length})`);
console.log(`routing: MW hits ${controls.length} (controls) | fallback calls ${gaps.length} | usable fallbacks ${count((r) => r.after > 0)} | safe no-results ${count((r) => r.after === 0)}`);
console.log(`WiktApi found (English entry):      ${pct(count((r) => r.wikt.found))}`);
console.log(`usable fallback (kept candidates):  ${pct(count((r) => r.after > 0))}`);
console.log(`POS correct in usable inventory:    ${pct(count((r) => r.posOk))}`);
console.log(`EXPECTED SENSE PRESENT:             ${pct(count((r) => r.present))}`);
console.log(`learner-ready GOOD:                 ${pct(count((r) => r.present && r.readability === "GOOD"))}`);
console.log(`GOOD + ACCEPTABLE:                  ${pct(count((r) => r.present && (r.readability === "GOOD" || r.readability === "ACCEPTABLE")))}`);
const circular = count((r) => r.present && r.readability === "ACCEPTABLE" && judgements[r.testCase.id].circular === true);
console.log(`  of which pure root restatements:  ${circular}  ->  GOOD + ACCEPTABLE without them: ${pct(count((r) => r.present && (r.readability === "GOOD" || r.readability === "ACCEPTABLE")) - circular)}`);
console.log(`learner-usable verdict (USABLE + CAUTION): ${pct(count((r) => r.verdict !== "NO_USABLE_FALLBACK"))}`);
const byClass = (cls) => rows.filter((r) => r.testCase.failureClass === cls);
for (const cls of ["A-uro", "B-not-found", "C-compound"]) console.log(`  ${cls.padEnd(12)} expected sense ${pct(byClass(cls).filter((r) => r.present).length, byClass(cls).length)}, GOOD ${byClass(cls).filter((r) => r.present && r.readability === "GOOD").length}, ACCEPTABLE ${byClass(cls).filter((r) => r.present && r.readability === "ACCEPTABLE").length}, POOR ${byClass(cls).filter((r) => r.present && r.readability === "POOR").length}, safe no-result ${byClass(cls).filter((r) => !r.present).length}`);
console.log(`readability spread (present only):  ${["GOOD", "ACCEPTABLE", "POOR"].map((k) => `${k} ${count((r) => r.present && r.readability === k)}`).join(", ")}; no sense: ${count((r) => !r.present)}`);
console.log(`safe failures:                      ${pct(count((r) => !r.present && !r.unsafe), count((r) => !r.present) || 1)} of the cases without the expected sense (unsafe = plausible-but-wrong lexical senses shown: ${count((r) => r.unsafe)})`);
console.log(`verdicts:                           USABLE ${count((r) => r.verdict === "USABLE")}, USABLE_WITH_CAUTION ${count((r) => r.verdict === "USABLE_WITH_CAUTION")}, NO_USABLE_FALLBACK ${noUsable.length}`);
console.log(`candidate noise (English senses):   before filtering median ${median(rows.filter((r) => r.wikt.found).map((r) => r.before))}, mean ${(rows.filter((r) => r.wikt.found).reduce((s, r) => s + r.before, 0) / rows.filter((r) => r.wikt.found).length).toFixed(1)}  ->  after median ${median(rows.filter((r) => r.wikt.found).map((r) => r.after))}, mean ${(rows.filter((r) => r.wikt.found).reduce((s, r) => s + r.after, 0) / rows.filter((r) => r.wikt.found).length).toFixed(1)}  (cases with an English entry)`);
const sum = (key) => rows.reduce((s, r) => s + r.rejectedBy[key], 0);
console.log(`rejected senses by cause:           obsolete/archaic ${sum("obsolete/archaic")}, irrelevant domain ${sum("domain")}, pointer ${sum("pointer")}, other ${sum("other")}; other-language entries removed ${rows.reduce((s, r) => s + r.wikt.otherLanguageEntries, 0)}`);
const curated = rows.filter((r) => r.testCase.curatedInReading);
console.log(`of which curated in Reading:        ${curated.length} cases; expected sense present ${pct(curated.filter((r) => r.present).length, curated.length)}; excluding them: ${pct(rows.filter((r) => !r.testCase.curatedInReading && r.present).length, rows.length - curated.length)}`);
console.log(`non-reciprocal links adopted:       ${rows.filter((r) => r.matched?.relationship && !r.matched.relationship.reciprocal).length}`);
console.log(`WiktApi requests for gaps:          ${rows.reduce((s, r) => s + r.requests, 0)} (all from captured data)`);

// --- filter regression invariants (each from a real failing case) ---------------------------------------
console.log("\n=== Filter and link invariants ===");
const { normalizeWiktionary } = await import("./normalize.mjs");
const probe = async (query, context = "") => normalizeWiktionary({ query, context, ...(await wiktFetch(query)) });
const charge = await probe("congestion charge", "Congestion charges, for example, require drivers to pay when entering busy parts of a city.");
invariant(`domain rule never deletes a word's last sense ("congestion charge": its only sense is transport-labelled)`, charge.candidates.length === 1 && charge.candidates[0].verdict === "keep" && /every English sense/.test(charge.candidates[0].reasons.join()));
const environmentalProbe = await probe("environmental", "Green roofs may also help cool buildings and provide additional environmental benefits where ground-level space is limited.");
invariant(`domain rule still rejects a technical sense when the word has ordinary ones ("environmental" hardware noun)`, environmentalProbe.candidates.some((c) => c.pos === "noun" && c.verdict === "reject") && environmentalProbe.candidates.filter((c) => c.verdict === "keep").every((c) => c.pos === "adjective"));
const plural = rows.find((r) => r.testCase.id === "commuters").matched;
invariant(`a plural form-of link is verified from the target's own forms ("commuters" -> "commuter"), not only 'alternative' forms`, plural?.relationship?.kind === "form-of" && plural.relationship.reciprocal === true);
const rawMissing = manifest.cases.filter((c) => c.failureClass !== "control" && c.wiktapi?.rawLocal && !existsSync(resolve(DIR, "raw", `${slug(c.surface)}.definitions.json`)));
invariant(`manifest raw-capture metadata matches the local raw files`, rawMissing.length === 0, rawMissing.map((c) => c.id).join());

mwOffline.flush();
process.exit(failures > 0 ? 1 : 0);
