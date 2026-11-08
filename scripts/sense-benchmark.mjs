// Contextual exact-sense benchmark. See benchmarks/sense/README.md.
//
//   node scripts/sense-benchmark.mjs                       offline: production resolver (V2) on the pinned snapshot
//   node scripts/sense-benchmark.mjs --resolver v1         the frozen V1 resolver (benchmarks/sense/resolver-v1.ts)
//   node scripts/sense-benchmark.mjs --live                real lookup (Merriam-Webster) + resolver
//   node scripts/sense-benchmark.mjs --live --update-snapshot
//   node scripts/sense-benchmark.mjs --save out.json / --compare before.json
//   node scripts/sense-benchmark.mjs --candidates leave remain   (list candidate senses)
//   node scripts/sense-benchmark.mjs --set holdout         the held-out cases (own snapshot)
//   node scripts/sense-benchmark.mjs --sensitivity         vary the V2 confidence thresholds
//   node scripts/sense-benchmark.mjs --min-evidence 1 --group-margin 2   run V2 with explicit thresholds
//
// Outcomes: AUTO_CORRECT (resolved, right sense), UNCERTAIN (resolver declined),
// AUTO_WRONG (resolved, wrong sense: the failure that matters most).
// Never calls the Anthropic API: the key is removed before any Wordly code runs.
import { readFileSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SET = (process.argv.includes("--set") ? process.argv[process.argv.indexOf("--set") + 1] : "main");
if (!["main", "holdout"].includes(SET)) { console.error("--set must be main or holdout"); process.exit(2); }
const SNAPSHOT_PATH = resolve(ROOT, SET === "holdout" ? "benchmarks/sense/snapshot-holdout.json" : "benchmarks/sense/snapshot.json");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

const href = (path) => pathToFileURL(resolve(ROOT, path)).href;
const CASES = SET === "holdout"
  ? (await import(href("benchmarks/sense/holdout.ts"))).HOLDOUT_CASES
  : (await import(href("benchmarks/sense/cases.ts"))).CASES;
const production = await import(href("src/lib/reading/context-sense.ts"));
const { flattenSenses, sentenceWords } = production;

const resolverName = option("--resolver") ?? "v2";
if (!["v1", "v2"].includes(resolverName)) { console.error("--resolver must be v1 or v2"); process.exit(2); }
const v1 = resolverName === "v1" ? await import(href("benchmarks/sense/resolver-v1.ts")) : null;

/** Normalise both resolvers to { status, primary?, candidates } */
function runResolver(input, thresholds) {
  if (v1) {
    const result = v1.resolveContextSense(input);
    return result ? { status: "resolved", primary: result.primary, candidates: [result.primary, ...result.alternatives] } : null;
  }
  const outcome = production.resolveContextSenseOutcome(input, thresholds);
  if (!outcome) return null;
  return outcome.status === "resolved"
    ? { status: "resolved", primary: outcome.primary, candidates: [outcome.primary, ...outcome.alternatives] }
    : { status: "uncertain", reason: outcome.reason, lemmaResolved: outcome.lemmaResolved, candidates: outcome.candidates };
}

async function liveLookup(forms) {
  try { process.loadEnvFile(resolve(ROOT, ".env.local")); } catch { /* env may already be set */ }
  delete process.env.ANTHROPIC_API_KEY; // sense selection never needs AI; never spend credit here
  if (!process.env.MERRIAM_WEBSTER_API_KEY) {
    console.error("MERRIAM_WEBSTER_API_KEY is required for --live / --candidates (set it in .env.local).");
    process.exit(2);
  }
  const { lookupDictionaryForm } = await import(href("src/lib/dictionary/mw.ts"));
  const out = {};
  for (const form of forms) {
    const result = await lookupDictionaryForm(form);
    out[form] = "entries" in result ? { entries: result.entries } : { notFound: true };
  }
  return out;
}

// --- candidates helper ------------------------------------------------------
if (flag("--candidates")) {
  const forms = args.filter((a) => !a.startsWith("--")).map((f) => f.toLowerCase());
  const data = await liveLookup(forms);
  for (const form of forms) {
    console.log(`## ${form}`);
    if (data[form].notFound) { console.log("  (not found)"); continue; }
    for (const s of flattenSenses(data[form].entries)) console.log(`  ${s.id} | ${s.definition}`);
  }
  process.exit(0);
}

// --- load candidate data ----------------------------------------------------
const live = flag("--live");
const forms = [...new Set(CASES.map((c) => c.clickedForm.toLowerCase()))];
let snapshot = null;
try { snapshot = JSON.parse(readFileSync(SNAPSHOT_PATH, "utf8")); } catch { /* handled below */ }

let data;
const drift = [];
if (live) {
  data = await liveLookup(forms);
  if (snapshot) {
    for (const form of forms) {
      const a = JSON.stringify(flattenSenses(snapshot.forms[form]?.entries ?? []).map((s) => [s.id, s.definition]));
      const b = JSON.stringify(flattenSenses(data[form].entries ?? []).map((s) => [s.id, s.definition]));
      if (a !== b) drift.push(form);
    }
  }
  if (flag("--update-snapshot")) {
    writeFileSync(SNAPSHOT_PATH, JSON.stringify({
      generatedAt: new Date().toISOString(),
      source: "lookupDictionaryForm (Merriam-Webster Learner's), no AI enrichment",
      forms: data,
    }, null, 1) + "\n");
    console.log(`Snapshot written: ${forms.length} forms\n`);
  }
} else {
  if (!snapshot) {
    console.error("No snapshot. Run: node scripts/sense-benchmark.mjs --live --update-snapshot");
    process.exit(2);
  }
  data = snapshot.forms;
}

// --- evaluate ---------------------------------------------------------------
const readingSource = readFileSync(resolve(ROOT, "src/data/urban-transport.tsx"), "utf8").replace(/\s+/g, " ");
const posOf = (id) => id.split(":")[2];
const lemmaOf = (id) => id.split(":")[1];

function evaluate(testCase, thresholds) {
  const form = testCase.clickedForm.toLowerCase();
  const entries = data[form]?.entries ?? [];
  const senses = flattenSenses(entries);
  const integrity = [];

  const expected = senses.find((s) => s.id === testCase.expectedSenseId);
  if (!expected) integrity.push(`expected sense ${testCase.expectedSenseId} is not among the candidates`);
  else if (!expected.definition.toLowerCase().startsWith(testCase.expectedDefinition.toLowerCase())) {
    integrity.push(`expected sense text changed: "${expected.definition.slice(0, 70)}"`);
  }
  if (lemmaOf(testCase.expectedSenseId) !== testCase.expectedLemma) integrity.push("expectedLemma does not match expectedSenseId");
  const words = sentenceWords(testCase.context);
  const wordIndex = words.findIndex((w) => w.toLowerCase() === form);
  if (wordIndex < 0) integrity.push("clicked form is not in the context sentence");
  if (testCase.source === "reading" && !readingSource.includes(testCase.context)) integrity.push("reading context is not verbatim in the passage");
  if (new Set(senses.map((s) => s.id)).size !== senses.length) integrity.push("duplicate sense ids");

  const result = wordIndex >= 0 && senses.length
    ? runResolver({ surface: form, sentence: testCase.context, wordIndex, entries }, thresholds)
    : null;
  const selected = result?.status === "resolved" ? result.primary : null;
  const shortlist = result?.candidates.slice(0, 3).map((s) => s.id) ?? [];
  const inShortlist = shortlist.includes(testCase.expectedSenseId);

  // What the Reading UI shows today: the adapter always returns a best guess (V2 only).
  let uiGuessCorrect = null;
  if (!v1 && wordIndex >= 0 && senses.length) {
    const guess = production.resolveContextSense({ surface: form, sentence: testCase.context, wordIndex, entries });
    uiGuessCorrect = guess?.primary.id === testCase.expectedSenseId;
  }

  let outcome;
  if (!result) outcome = "NO_RESULT";
  else if (result.status === "uncertain") outcome = "UNCERTAIN";
  else outcome = selected.id === testCase.expectedSenseId ? "AUTO_CORRECT" : "AUTO_WRONG";

  let stage = null;
  if (outcome === "AUTO_WRONG") {
    if (integrity.length) stage = "case-integrity";
    else if (selected.lemma !== testCase.expectedLemma) {
      stage = senses.some((s) => s.lemma === testCase.expectedLemma) ? "lemma-selection" : "lemma-resolution";
    } else if (selected.partOfSpeech !== posOf(testCase.expectedSenseId)) stage = "pos-handling";
    else stage = "sense-ranking";
  } else if (outcome === "UNCERTAIN") {
    stage = result.reason;
  } else if (outcome === "NO_RESULT") stage = "no-candidates";
  return { testCase, outcome, selected, stage, integrity, shortlist, inShortlist, lemmaResolved: result?.lemmaResolved ?? null, uiGuessCorrect };
}

function summarize(results) {
  const count = (o) => results.filter((r) => r.outcome === o).length;
  const auto = results.filter((r) => r.outcome === "AUTO_CORRECT" || r.outcome === "AUTO_WRONG");
  return {
    total: results.length,
    autoCorrect: count("AUTO_CORRECT"),
    uncertain: count("UNCERTAIN"),
    autoWrong: count("AUTO_WRONG"),
    noResult: count("NO_RESULT"),
    coverage: auto.length,
    uncertainInShortlist: results.filter((r) => r.outcome === "UNCERTAIN" && r.inShortlist).length,
    uiGuessCorrect: results.filter((r) => r.uiGuessCorrect).length,
  };
}

const percent = (a, b) => (b === 0 ? "n/a" : `${((a / b) * 100).toFixed(1)}%`);
const pad = (s, n) => String(s).padEnd(n);

// --- sensitivity (V2 only) --------------------------------------------------
if (flag("--sensitivity")) {
  if (v1) { console.error("--sensitivity applies to V2 only."); process.exit(2); }
  console.log("Threshold sensitivity (V2). Default is minEvidence 2 / senseMargin 2 / groupMargin 2.\n");
  console.log(pad("minEvidence", 12), pad("senseMargin", 12), pad("groupMargin", 12), pad("correct", 8), pad("uncertain", 10), pad("wrong", 6), "coverage  resolved-accuracy");
  for (const minEvidence of [1, 2, 3]) {
    for (const minSenseMargin of [1, 2, 3]) {
      for (const minGroupMargin of [1, 2]) {
        const s = summarize(CASES.map((c) => evaluate(c, { minEvidence, minSenseMargin, minGroupMargin })));
        console.log(pad(minEvidence, 12), pad(minSenseMargin, 12), pad(minGroupMargin, 12), pad(s.autoCorrect, 8), pad(s.uncertain, 10), pad(s.autoWrong, 6), pad(`${s.coverage}/${s.total}`, 9), percent(s.autoCorrect, s.coverage));
      }
    }
  }
  process.exit(0);
}

const cliThresholds = {};
if (option("--min-evidence")) cliThresholds.minEvidence = Number(option("--min-evidence"));
if (option("--group-margin")) cliThresholds.minGroupMargin = Number(option("--group-margin"));
if (option("--sense-margin")) cliThresholds.minSenseMargin = Number(option("--sense-margin"));
const results = CASES.map((c) => evaluate(c, cliThresholds));
const sum = summarize(results);

// --- report -----------------------------------------------------------------
console.log(`Contextual Sense Benchmark  [resolver ${resolverName.toUpperCase()}]  (${live ? "LIVE lookup" : `offline snapshot ${snapshot.generatedAt.slice(0, 10)}`})\n`);
const TAG = { AUTO_CORRECT: "CORRECT  ", UNCERTAIN: "UNCERTAIN", AUTO_WRONG: "WRONG    ", NO_RESULT: "NO_RESULT" };
for (const r of results) {
  const label = `${r.testCase.clickedForm} → ${r.selected?.lemma ?? (r.shortlist[0] ? r.shortlist[0].split(":")[1] : "?")}`;
  let detail;
  if (r.outcome === "AUTO_CORRECT") detail = r.selected.id;
  else if (r.outcome === "AUTO_WRONG") detail = `${r.selected.id}  (expected ${r.testCase.expectedSenseId})  [${r.stage}]`;
  else if (r.outcome === "UNCERTAIN") detail = `[${r.stage}] expected ${r.testCase.expectedSenseId} ${r.inShortlist ? "in" : "NOT in"} top-3: ${r.shortlist.join(", ")}`;
  else detail = "no candidates";
  console.log(`${TAG[r.outcome]} ${pad(r.testCase.id, 28)} ${pad(label, 26)} ${detail}`);
}

console.log(`\nAuto-correct:  ${sum.autoCorrect}/${sum.total}  (${percent(sum.autoCorrect, sum.total)})`);
console.log(`Uncertain:     ${sum.uncertain}/${sum.total}  (${percent(sum.uncertain, sum.total)})`);
console.log(`Auto-wrong:    ${sum.autoWrong}/${sum.total}  (${percent(sum.autoWrong, sum.total)})`);
if (sum.noResult) console.log(`No result:     ${sum.noResult}/${sum.total}`);
console.log(`Automatic coverage:            ${sum.coverage}/${sum.total}  (${percent(sum.coverage, sum.total)})`);
console.log(`Accuracy when auto-resolved:   ${sum.autoCorrect}/${sum.coverage}  (${percent(sum.autoCorrect, sum.coverage)})`);
if (sum.uncertain) console.log(`Uncertain with expected sense in top-3 candidates: ${sum.uncertainInShortlist}/${sum.uncertain}`);
if (!v1) console.log(`UI adapter best guess (what the Reading UI shows until Phase B): ${sum.uiGuessCorrect}/${sum.total} correct`);

const categories = [...new Set(CASES.flatMap((c) => c.categories))];
console.log("\nBy category (a case counts in each of its categories):");
console.log(`  ${pad("category", 14)} ${pad("correct", 9)} ${pad("uncertain", 10)} ${pad("wrong", 6)} coverage`);
for (const category of categories) {
  const inCategory = results.filter((r) => r.testCase.categories.includes(category));
  const s = summarize(inCategory);
  console.log(`  ${pad(category, 14)} ${pad(`${s.autoCorrect}/${s.total}`, 9)} ${pad(s.uncertain, 10)} ${pad(s.autoWrong, 6)} ${s.coverage}/${s.total}`);
}

const wrong = results.filter((r) => r.outcome === "AUTO_WRONG");
if (wrong.length) {
  console.log("\nAuto-wrong cases:");
  for (const r of wrong) {
    console.log(`  ${r.testCase.id}  [${r.stage}]`);
    console.log(`    context:  ${r.testCase.context}`);
    console.log(`    expected: ${r.testCase.expectedSenseId} — ${r.testCase.expectedGloss}`);
    console.log(`    selected: ${r.selected.id} — ${r.selected.definition.slice(0, 90)}`);
  }
}
const byReason = {};
for (const r of results.filter((x) => x.outcome === "UNCERTAIN")) byReason[r.stage] = (byReason[r.stage] ?? 0) + 1;
if (Object.keys(byReason).length) console.log("\nUncertain by reason:", JSON.stringify(byReason));

const integrityProblems = results.filter((r) => r.integrity.length);
for (const r of integrityProblems) console.log(`INTEGRITY ${r.testCase.id}: ${r.integrity.join("; ")}`);
if (integrityProblems.length) console.log(`\nCASE INTEGRITY PROBLEMS: ${integrityProblems.length} case(s) — fix the dataset/snapshot before trusting results.`);
if (drift.length) console.log(`\nDictionary drift vs snapshot for: ${drift.join(", ")} (re-run with --update-snapshot after reviewing).`);

// --- save / compare ---------------------------------------------------------
const summary = {
  generatedAt: new Date().toISOString(),
  resolver: resolverName,
  mode: live ? "live" : "snapshot",
  total: sum.total,
  passed: sum.autoCorrect,
  autoCorrect: sum.autoCorrect,
  uncertain: sum.uncertain,
  autoWrong: sum.autoWrong,
  cases: Object.fromEntries(results.map((r) => [r.testCase.id, {
    pass: r.outcome === "AUTO_CORRECT",
    outcome: r.outcome,
    selected: r.selected?.id ?? null,
    expected: r.testCase.expectedSenseId,
    stage: r.stage,
    shortlist: r.shortlist,
  }])),
};
if (option("--save")) {
  writeFileSync(resolve(process.cwd(), option("--save")), JSON.stringify(summary, null, 1) + "\n");
  console.log(`\nResults saved to ${option("--save")}`);
}

// A V1-format file has no `outcome`: V1 always auto-selects, so pass/fail maps to correct/wrong.
const outcomeOf = (c) => c.outcome ?? (c.pass ? "AUTO_CORRECT" : "AUTO_WRONG");

let seriousRegressions = 0;
if (option("--compare")) {
  const before = JSON.parse(readFileSync(resolve(process.cwd(), option("--compare")), "utf8"));
  const label = before.resolver ? before.resolver.toUpperCase() : "V1";
  const buckets = {};
  const put = (key, id) => { (buckets[key] ??= []).push(id); };
  for (const id of Object.keys(summary.cases)) {
    const a = before.cases[id], b = summary.cases[id];
    if (!a) continue;
    const from = outcomeOf(a), to = b.outcome;
    if (from === "AUTO_CORRECT") put(to === "AUTO_CORRECT" ? "PASS → still correct" : to === "UNCERTAIN" ? "PASS → UNCERTAIN (coverage regression)" : "PASS → AUTO_WRONG (SERIOUS)", id);
    else if (from === "AUTO_WRONG") put(to === "AUTO_CORRECT" ? "FAIL → now correct" : to === "UNCERTAIN" ? "FAIL → UNCERTAIN (made safe)" : a.selected === b.selected ? "FAIL → same wrong answer" : "FAIL → different wrong answer", id);
    else put(`${from} → ${to}`, id);
  }
  const prevCorrect = before.autoCorrect ?? before.passed;
  console.log(`\nCompare vs ${option("--compare")} (${label}): correct ${prevCorrect}/${before.total} → ${sum.autoCorrect}/${sum.total}; wrong ${before.autoWrong ?? before.total - before.passed} → ${sum.autoWrong}`);
  const order = ["PASS → still correct", "FAIL → now correct", "FAIL → UNCERTAIN (made safe)", "FAIL → same wrong answer", "FAIL → different wrong answer", "PASS → UNCERTAIN (coverage regression)", "PASS → AUTO_WRONG (SERIOUS)"];
  for (const key of [...order, ...Object.keys(buckets).filter((k) => !order.includes(k))]) {
    if (!buckets[key]) continue;
    console.log(`  ${pad(key, 42)} ${pad(buckets[key].length, 3)} ${key === "PASS → still correct" ? "" : buckets[key].join(", ")}`);
  }
  seriousRegressions = (buckets["PASS → AUTO_WRONG (SERIOUS)"] ?? []).length;
  const added = Object.keys(summary.cases).filter((id) => !before.cases[id]);
  const removed = Object.keys(before.cases).filter((id) => !summary.cases[id]);
  if (added.length || removed.length) console.log(`  cases added: ${added.join(", ") || "none"}; removed: ${removed.join(", ") || "none"}`);
}

if (integrityProblems.length) process.exit(2);
if (seriousRegressions > 0) process.exit(1);
if (flag("--strict") && (sum.autoWrong > 0)) process.exit(1);
