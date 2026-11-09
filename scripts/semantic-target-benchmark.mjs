// Semantic Target benchmark: measures what Wordly does for a click against the product contract in
// benchmarks/semantic-target/cases.mjs, across Reading -> EN gloss -> VI path -> Save -> My Words -> Practice.
//
//   npm run bench:target            report only (always exits 0)
//   npm run bench:target:strict     exits 1 if any contract dimension is violated (the full contract)
//   npm run bench:target:strict:all same gate (kept as an alias from when Practice surface was gated separately)
//   node scripts/semantic-target-benchmark.mjs --json out.json
//   node scripts/semantic-target-benchmark.mjs --build-fixture <raw-capture-cache.json>
//       rebuilds benchmarks/semantic-target/mw-captures.json (only responses this run touches that the other
//       fixtures lack)
//
// Offline and read-only: Merriam-Webster from captured fixtures, Wiktionary from the bounded source subset,
// no network, no AI. Vietnamese support is checked with a deterministic stand-in translator that derives its output
// from the exact English definition it receives, so a Vietnamese string attached to the wrong sense is detectable. The expectations are the CONTRACT; they are not adjusted to the implementation.
import { readFileSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadPracticeSession } from "./practice-loader.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
delete process.env.ANTHROPIC_API_KEY;
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";

const args = process.argv.slice(2);
const STRICT = args.includes("--strict") || args.includes("--strict-all");
// Every contract dimension is gated. (Vietnamese support is reported as UNSUPPORTED, which is not a gated class.)
const jsonOut = args.includes("--json") ? args[args.indexOf("--json") + 1] : null;
const buildSource = args.includes("--build-fixture") ? JSON.parse(readFileSync(args[args.indexOf("--build-fixture") + 1], "utf8")) : null;

const readJson = (path) => { try { return JSON.parse(readFileSync(resolve(ROOT, path), "utf8")); } catch { return {}; } };
const CAPTURES = "benchmarks/semantic-target/mw-captures.json";
const base = { ...readJson("benchmarks/lexical/mw-raw.json"), ...readJson("benchmarks/lexical/mw-units.json") };
const captures = buildSource ? {} : readJson(CAPTURES);
const used = new Set();
const missing = new Set();
globalThis.fetch = async (url) => {
  const u = String(url);
  if (!u.includes("dictionaryapi.com/api/v3/references/learners/json/")) return new Response("[]", { status: 200 });
  const key = decodeURIComponent(u.split("/json/")[1].split("?")[0]).toLowerCase();
  const body = key in base ? base[key] : buildSource ? buildSource[key] : captures[key];
  if (body === undefined) { missing.add(key); throw new Error(`No captured Merriam-Webster response for "${key}"`); }
  used.add(key);
  return new Response(JSON.stringify(body), { status: 200 });
};

const href = (path) => pathToFileURL(resolve(ROOT, path)).href;
const mw = await import(href("src/lib/dictionary/mw.ts"));
const cs = await import(href("src/lib/reading/context-sense.ts"));
const fb = await import(href("src/lib/dictionary/fallback-wiktionary.ts"));
const { discoverLexicalUnits } = await import(href("src/lib/dictionary/lexical-units.ts"));
const { promotableUnit, promotedTarget } = await import(href("src/lib/reading/unit-promotion.ts"));
const { phraseSuggestions } = await import(href("src/lib/reading/phrase-assist.ts"));
const ses = await import(href("src/lib/reading/session.ts"));
const { CASES } = await import(href("benchmarks/semantic-target/cases.mjs"));

// Vietnamese support: the real pipeline (enrichment attaches support to each exact sense) with a stand-in translator
// whose output is a function of the English definition it is given. The check cannot judge translation QUALITY
// (that is the model's); it proves WHICH sense each Vietnamese string belongs to and that every route reaches it.
const enrichment = await import(href("src/lib/dictionary/enrichment.ts"));
const definitionKey = (definition) => String(definition).toLowerCase().split(/\s+(?:see also|compare)\b/i)[0].replace(/\s+/g, " ").replace(/[.:;,\s]+$/, "").trim();
const stubVi = (definition) => `VI«${definitionKey(definition)}»`;
enrichment.setEnrichmentTranslatorForTests(async (entry) => entry.meanings.map((meaning) => ({ definitionVi: stubVi(meaning.definition), synonyms: [] })));

// Practice's own session logic (transpiled by the shared loader; see scripts/practice-loader.mjs).
const ps = await loadPracticeSession(ROOT);

// --- the Reading sentences, from the repository ---
const grab = (text, from, to) => [...text.slice(from, to).matchAll(/^\s+"([^"]{60,})",?\s*$/gm)].map((m) => m[1]);
const rp = readFileSync(resolve(ROOT, "src/data/reading-passages.ts"), "utf8");
const urbanSrc = readFileSync(resolve(ROOT, "src/data/urban-transport.tsx"), "utf8");
const heatAt = rp.indexOf('slug: "urban-heat"'), aiAt = rp.indexOf('slug: "ai-and-learning"');
const citiesSrc = readFileSync(resolve(ROOT, "src/data/cities-congestion.ts"), "utf8");
const sentences = [...grab(urbanSrc, urbanSrc.indexOf("export const paragraphs"), urbanSrc.length).slice(0, 4), ...grab(rp, heatAt, aiAt), ...grab(rp, aiAt, rp.length), ...grab(citiesSrc, citiesSrc.indexOf("paragraphs: ["), citiesSrc.indexOf("sourceNotes"))].flatMap((p) => cs.splitSentences(p).map((s) => s.trim()));
const wordsOf = (s) => cs.sentenceWords(s).map((w) => w.toLowerCase());
const lower = (s) => String(s ?? "").toLowerCase();
const form = (s) => lower(s).split(/[-\s]+/).filter(Boolean).join(" ");

// --- tiny content-stem helper for the decision-rule probes (diagnostic only; not product code) ---
const STOP = new Set("a an the and or but of to in on at by for with from as is are was were be been it its this that these those not no than then so such also may can will would could should have has had do does did which who what when where how into onto about over more most one something someone people used make makes thing things way part get got let say too any all out off per yet nor own via why".split(" "));
const stem = (w) => { const l = w.toLowerCase(); const b = l.length > 4 ? l.replace(/(?:ing|ed|es|s)$/, "") : l; return b.replace(/e$/, "").slice(0, 6); };
const stems = (text) => new Set((String(text).toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => w.length > 2 && !STOP.has(w)).map(stem));

const rows = [];
for (const c of CASES) {
  const sentence = sentences.find((s) => s.includes(c.needle));
  const row = { c, dims: [], info: {} };
  rows.push(row);
  if (!sentence) { row.error = "sentence not found"; continue; }
  const words = wordsOf(sentence);
  const exprStart = words.findIndex((_, i) => c.expression.split(" ").every((w, k) => words[i + k] === w));
  const idx = (exprStart >= 0 ? exprStart : 0) + Math.max(0, c.expression.split(" ").indexOf(c.click));
  if (words[idx] !== c.click) { row.error = `click "${c.click}" not at position ${idx}`; continue; }
  row.sentence = sentence; row.idx = idx;
  const expected = c.expected;
  const add = (dim, klass, status, detail = "") => row.dims.push({ dim, klass, status, detail });

  try {
    // ===== READING: what the app does today for this click (discovery -> promotion -> lookup -> resolver) =====
    const units = await discoverLexicalUnits(sentence, idx);
    const promoted = promotableUnit(units, idx);
    const click = { sentence, wordIndex: idx };
    const target = (promoted ? promotedTarget(click, promoted) : null) ?? { surface: c.click, span: [idx, idx], sentence, wordIndex: idx };
    const weakOffers = phraseSuggestions(sentence, units.filter((u) => u.role !== "primary")).filter((s) => s.span[0] <= idx && idx <= s.span[1]);
    const spanning = units.find((u) => u.span[0] <= idx && idx <= u.span[1]);
    row.role = spanning ? { role: spanning.role, basis: spanning.basis, tier: spanning.tier, canonical: spanning.canonical } : null;
    const cur = { promote: Boolean(promoted), scope: promoted ? "unit" : "standalone", offerLarger: weakOffers.length > 0, escape: Boolean(promoted && target.span[0] !== target.span[1]) };
    row.info.units = units.map((u) => `${u.surface}→${u.canonical} [${u.source}/${u.tier}]`);

    const query = target.canonical ?? target.surface;
    let entries = [];
    let source = "merriam-webster";
    if (target.source === "wiktionary") { entries = await fb.lookupFallbackEntries(query); source = "wiktionary"; }
    else { const r = await mw.lookupDictionaryForm(query); if ("entries" in r) entries = r.entries; }
    const outcome = entries.length ? cs.resolveContextSenseOutcome({ surface: query, sentence, wordIndex: target.wordIndex, entries }) : null;
    const candidates = outcome ? (outcome.status === "resolved" ? [outcome.primary, ...outcome.alternatives] : outcome.candidates) : [];
    cur.sense = { status: outcome?.status ?? "none", ids: outcome ? (outcome.status === "resolved" ? [outcome.primary.id] : candidates.map((s) => s.id)) : [] };
    cur.canonical = promoted ? promoted.canonical : (candidates[0]?.lemma ?? null);
    row.cur = cur; row.target = target;

    // ===== contract: target =====
    add("promotion", "TARGET", expected.promote === cur.promote ? "PASS" : "FAIL", expected.promote ? "unit should be primary" : cur.promote ? `promoted \`${promoted.canonical}\` but the click should stay primary` : "");
    if (expected.promote) add("offer", "TARGET", "N/A");
    else if (expected.offerLarger === "optional") add("offer", "TARGET", "PASS", "optional");
    else add("offer", "TARGET", expected.offerLarger === cur.offerLarger ? "PASS" : "FAIL", expected.offerLarger ? (cur.promote ? "unit should be a secondary offer, but it is the primary target" : "no secondary offer of the larger unit") : "unexpected offer");
    if (expected.promote) add("escape", "TARGET", cur.promote && cur.escape ? "PASS" : "FAIL", "secondary route to the single word");
    const canonicalOk = form(cur.canonical) === form(expected.canonical) || (cur.scope === "standalone" && candidates.some((s) => form(s.lemma) === form(expected.canonical)));
    add("canonical", "TARGET", canonicalOk ? "PASS" : "FAIL", `expected \`${expected.canonical}\`, target is \`${cur.canonical}\``);

    // ===== sense (resolver / ranking: reported, not part of the target contract) =====
    if (expected.senseIds === null) add("sense", "SENSE", "NO_EXPECTATION", "no stable expectation recorded");
    else if (cur.scope !== expected.scope) add("sense", "SENSE", "N/A", "different target");
    else if (cur.sense.status === "resolved" && expected.senseIds.includes(cur.sense.ids[0])) add("sense", "SENSE", "PASS", `resolved ${cur.sense.ids[0]}`);
    else if (cur.sense.status === "uncertain" && cur.sense.ids.some((id) => expected.senseIds.includes(id))) add("sense", "SENSE", "PASS", "uncertain, learner chooses from a list that contains the right sense");
    else add("sense", "SENSE", "FAIL", `${cur.sense.status}: ${cur.sense.ids.slice(0, 3).join(", ")}${cur.sense.ids.length > 3 ? ", ..." : ""} (expected ${expected.senseIds.join(" | ")})`);

    // ===== Save =====
    const chosen = outcome ? (outcome.status === "resolved" ? outcome.primary : candidates.find((s) => expected.senseIds?.includes(s.id)) ?? candidates[0]) : null;
    if (!chosen) { add("save", "UNSUPPORTED", "UNSUPPORTED", "no sense to save"); continue; }
    const meaning = ses.sessionMeaningFor(target, chosen, candidates.filter((s) => s.id !== chosen.id));
    const saved = ses.savedItemFor(meaning, "2026-01-01T00:00:00.000Z");
    row.saved = saved;
    add("source", "SOURCE_MISMATCH", (saved.source?.provider ?? "merriam-webster") === (cur.scope === expected.scope ? expected.source : saved.source?.provider ?? "merriam-webster") ? "PASS" : "FAIL", `saved source ${saved.source?.provider ?? "merriam-webster"}, expected ${expected.source}`);
    add("save-surface", "SURFACE_MISMATCH", lower(saved.sourceWord) === lower(expected.encounteredSurface) ? "PASS" : "FAIL", `saved encountered form \`${saved.sourceWord}\`, expected \`${expected.encounteredSurface}\``);
    add("save-scope", "TARGET", form(saved.word) === form(expected.canonical) ? "PASS" : "FAIL", `saved canonical \`${saved.word}\`, expected \`${expected.canonical}\``);

    // ===== EN gloss =====
    const g = ses.readingGloss(chosen);
    const practiceGloss = ses.learnerGloss(chosen.id, chosen.definition);
    const sameGloss = lower(g.text).replace(/\W/g, "") === lower(practiceGloss).replace(/\W/g, "") || (!g.controlled && !(chosen.id in (await import(href("src/data/practice-glosses.ts"))).PRACTICE_GLOSSES) && !chosen.shortGloss);
    add("gloss-consistency", "GLOSS_MISMATCH", sameGloss ? "PASS" : "FAIL", `Reading «${g.text}» vs Practice «${practiceGloss}»`);
    if (expected.gloss && cur.scope === expected.scope) add("gloss", "GLOSS_MISMATCH", g.text === expected.gloss ? "PASS" : "FAIL", `«${g.text}» (expected «${expected.gloss}»)`);
    row.info.gloss = g.text;
    if (expected.offer?.gloss) {
      const offered = cs.flattenSenses(fb.WIKTIONARY_FALLBACK.entries(expected.offer.canonical)).find((x) => expected.offer.senseIds?.includes(x.id));
      const offeredGloss = offered ? ses.readingGloss(offered).text : null;
      add("offer-gloss", "GLOSS_MISMATCH", offeredGloss === expected.offer.gloss ? "PASS" : "FAIL", `offered unit gloss «${offeredGloss}»`);
    }

    // ===== VI: the Vietnamese attached to THIS exact sense (VI_PASS / VI_MISSING / VI_MISMATCH) =====
    const expectedVi = stubVi(chosen.definition);
    const viStatus = !chosen.definitionVi ? "VI_MISSING" : chosen.definitionVi === expectedVi ? "VI_PASS" : "VI_MISMATCH";
    row.info.vi = viStatus;
    add("vi", viStatus === "VI_MISMATCH" ? "TRANSLATION_MISMATCH" : "VI_MISSING", viStatus === "VI_PASS" ? "PASS" : "FAIL", `${viStatus}: ${chosen.id} has ${chosen.definitionVi ?? "no Vietnamese"} (expected the translation of its own definition)`);
    add("vi-saved", "TRANSLATION_MISMATCH", saved.definitionVi === chosen.definitionVi && saved.id === chosen.id ? "PASS" : "FAIL", "the saved item carries exactly the same exact-sense Vietnamese");

    // ===== My Words (consumes the saved item verbatim) =====
    const encounteredShown = Boolean(saved.source && saved.sourceWord && lower(saved.sourceWord) !== lower(saved.word));
    row.info.myWords = `${saved.word} · ${saved.partOfSpeech}${encounteredShown ? ` (in your reading: ${saved.sourceWord})` : lower(saved.sourceWord) !== lower(saved.word) ? " (encountered form not shown)" : ""}`;

    // ===== Practice (the real session logic on the saved item) =====
    const session = ps.createPracticeSession([saved]);
    const prompt = ps.getNextPracticePrompt(session);
    add("practice-target", "TARGET", prompt?.prompt.meaningId === saved.id && prompt.prompt.meaning.word === saved.word ? "PASS" : "FAIL", "the same saved item reaches Practice");
    // A context task is built from the original sentence: it must blank exactly the encountered span as ONE target, put
    // the surface back to reproduce the sentence, expect that surface, and not accept a canonical that does not fit.
    const blank = ps.getBlankedExample(saved);
    const answer = ps.getContextAnswer(saved);
    const context = ps.getMeaningContext(saved);
    const restores = blank !== null && answer !== null && blank.split("______").length === 2 && blank.replace("______", answer) === context;
    const surfaceOk = restores && lower(answer) === lower(expected.encounteredSurface);
    const canonicalLeak = lower(saved.word) !== lower(expected.encounteredSurface) && ps.getContextAnswers(saved).includes(ps.normalizeAnswer(saved.word));
    add("practice-surface", "SURFACE_MISMATCH", surfaceOk && !canonicalLeak ? "PASS" : "FAIL", `context task ${blank === null ? "unavailable" : `blanks «${answer}»`}, expected «${expected.encounteredSurface}»${canonicalLeak ? "; the canonical form is wrongly accepted" : ""}`);
    row.info.practice = `${saved.word} (meaning tasks) / «${answer ?? "-"}» (context task)`;

    // ===== cross-feature agreement: Reading -> Save -> My Words -> Practice use the same target =====
    const readingKey = `${chosen.lemma}|${chosen.id}`;
    add("cross-feature", "TARGET", `${saved.word}|${saved.id}` === readingKey && `${prompt?.prompt.meaning.word}|${prompt?.prompt.meaningId}` === readingKey ? "PASS" : "FAIL", "Reading/Save/My Words/Practice share one target");

  } catch (error) {
    row.error = String(error.message ?? error);
  }
}

// ===================================================================== report =====
const pad = (s, n) => String(s).padEnd(n);
const mark = (r) => r.dims.filter((d) => d.status === "FAIL");
const targetFail = (r) => r.dims.some((d) => d.klass === "TARGET" && d.status === "FAIL");

console.log("SEMANTIC TARGET BENCHMARK  (expectations = product contract; rows = real Reading clicks)\n");
console.log(pad("click (expression)", 34), pad("contract target", 30), pad("promote?", 9), pad("offer?", 8), pad("app today", 34), "violations");
for (const r of rows) {
  const { c } = r;
  if (r.error) { console.log(pad(`${c.click} (${c.expression})`, 34), "ERROR", r.error); continue; }
  const e = c.expected;
  const today = r.cur.promote ? `PROMOTES ${r.target.canonical ?? r.target.surface}` : "standalone";
  const fails = mark(r).map((d) => d.dim).filter((d) => !["sense"].includes(d));
  console.log(pad(`${c.click} (${c.expression})${c.certainty === "ambiguous" ? " ~" : ""}`, 34), pad(`${e.scope}: ${e.canonical}`, 30), pad(e.promote ? "YES" : "no", 9), pad(e.promote ? "-" : String(e.offerLarger), 8), pad(today, 34), fails.join(", ") || "-");
}
console.log("  (~ = genuinely ambiguous row: the expectation is the contract default, violations are SOFT)\n");

const ok = rows.filter((r) => !r.error);
const hard = ok.filter((r) => r.c.certainty === "clear" && targetFail(r));
const soft = ok.filter((r) => r.c.certainty === "ambiguous" && targetFail(r));
const over = ok.filter((r) => !r.c.expected.promote && r.cur.promote);
const under = ok.filter((r) => r.c.expected.promote && !r.cur.promote);
const count = (klass, status = "FAIL") => ok.reduce((n, r) => n + r.dims.filter((d) => d.klass === klass && d.status === status).length, 0);

console.log("SUMMARY");
console.log(`  rows: ${rows.length} (${new Set(CASES.map((c) => c.expression)).size} expressions)   errors: ${rows.length - ok.length}`);
console.log(`  TARGET violations (promotion / offer / canonical / save scope): hard ${hard.length}, soft ${soft.length}  of ${ok.length} rows`);
console.log(`    over-promotion  (a unit became primary but the click should stay primary): ${over.length}`);
console.log(`    under-promotion (the unit should be primary but is not):                  ${under.length}`);
console.log(`  SURFACE_MISMATCH  save: ${ok.filter((r) => r.dims.some((d) => d.dim === "save-surface" && d.status === "FAIL")).length} rows   practice cloze: ${ok.filter((r) => r.dims.some((d) => d.dim === "practice-surface" && d.status === "FAIL")).length} rows`);
console.log(`  SOURCE_MISMATCH: ${count("SOURCE_MISMATCH")}   GLOSS_MISMATCH: ${count("GLOSS_MISMATCH")}   cross-feature TARGET_MISMATCH: ${ok.filter((r) => r.dims.some((d) => d.dim === "cross-feature" && d.status === "FAIL")).length}   practice-target: ${ok.filter((r) => r.dims.some((d) => d.dim === "practice-target" && d.status === "FAIL")).length}`);
  console.log(`  VI  VI_PASS: ${ok.filter((r) => r.info.vi === "VI_PASS").length}   VI_MISSING: ${ok.filter((r) => r.info.vi === "VI_MISSING").length}   VI_MISMATCH: ${ok.filter((r) => r.info.vi === "VI_MISMATCH").length}   (stand-in translator: proves which sense each Vietnamese string belongs to, not translation quality)`);
console.log(`  SENSE (resolver ranking, outside the target contract): ${count("SENSE")} FAIL, ${count("SENSE", "PASS")} PASS, ${count("SENSE", "NO_EXPECTATION")} no expectation`);

console.log("\nSENSE FAILURES (resolver / ranking; outside the target contract, reported for completeness)");
for (const r of ok) for (const d of r.dims) if (d.dim === "sense" && d.status === "FAIL") console.log(`  ${pad(`${r.c.click} (${r.c.expression})`, 34)} ${d.detail}`);
console.log("\nCURRENT PROMOTIONS THAT VIOLATE THE CONTRACT");
for (const r of over) console.log(`  ${pad(`${r.c.click} (${r.c.expression})`, 34)} -> promotes \`${r.cur.canonical}\` [${r.target.source ?? "merriam-webster"}]  ${r.c.certainty === "ambiguous" ? "(soft: ambiguous row)" : "(HARD)"}`);
console.log("CURRENT PROMOTIONS THAT MATCH THE CONTRACT");
for (const r of ok.filter((r) => r.c.expected.promote && r.cur.promote)) console.log(`  ${pad(`${r.c.click} (${r.c.expression})`, 34)} -> \`${r.cur.canonical}\``);
if (under.length) { console.log("EXPECTED PROMOTIONS THE APP DOES NOT MAKE"); for (const r of under) console.log(`  ${r.c.click} (${r.c.expression})`); }

console.log("\nCROSS-FEATURE (representative rows)");
console.log(pad("case", 26), pad("Reading target", 30), pad("EN gloss", 34), pad("VI path", 30), pad("Save (word|id | encountered)", 52), "Practice");
for (const key of ["taken place/taken", "point out/point", "air conditioning/conditioning", "air conditioning/air", "green roofs/roofs", "green space/green", "green space/space", "greater/greater", "limited/limited", "health risks/risks"]) {
  const r = rows.find((x) => x.c.id === key);
  if (!r || r.error || !r.saved) continue;
  console.log(pad(key, 26), pad(`${r.cur.scope}: ${r.cur.canonical}`, 30), pad(String(r.info.gloss).slice(0, 32), 34), pad(String(r.info.vi).replace(/ \(.*\)/, "").slice(0, 28), 30), pad(`${r.saved.word}|${r.saved.id} | ${r.saved.sourceWord}`.slice(0, 50), 52), r.info.practice);
}

console.log("\nUNIT ROLE PER CLICK (the decision: primary = replaces the clicked word, secondary = offered next to it)");
console.log(pad("click (expression)", 38), pad("contract", 11), pad("role", 11), pad("basis", 24), "unit");
for (const r of ok.filter((x) => x.role)) console.log(pad(`${r.c.click} (${r.c.expression})`, 38), pad(r.c.expected.promote ? "promote" : "standalone", 11), pad(r.role.role, 11), pad(r.role.basis, 24), `${r.role.canonical} [${r.role.tier}]${(r.role.role === "primary") === r.c.expected.promote ? "" : "   <-- violates the contract"}`);
const withUnit = ok.filter((x) => x.role && x.role.tier === "defined");
console.log(`decision matches the contract on ${withUnit.filter((r) => (r.role.role === "primary") === r.c.expected.promote).length}/${withUnit.length} rows that have a verified unit (${withUnit.filter((r) => r.c.certainty === "clear" && (r.role.role === "primary") === r.c.expected.promote).length}/${withUnit.filter((r) => r.c.certainty === "clear").length} clear)\n`);

console.log("\nSTATIC AUDIT (what the code paths do)");
const src = (p) => readFileSync(resolve(ROOT, p), "utf8");
const mwSrc = src("src/lib/dictionary/mw.ts");
const runOnBody = mwSrc.slice(mwSrc.indexOf("async function definedRunOnEntries"), mwSrc.indexOf("/** Entries for the lemma(s) a form belongs to"));
console.log(`  MW defined run-on entries (point out, take place, rather than...) pass through AI/VI enrichment: ${/enrichDictionaryEntries/.test(runOnBody) ? "yes" : "NO - no Vietnamese support for a promoted run-on"}`);
console.log(`  Wiktionary fallback senses carry a Vietnamese definition: ${/definitionVi/.test(src("src/lib/dictionary/fallback-wiktionary.ts")) ? "yes" : "NO"}`);
console.log(`  Reading promotes only units whose role was decided primary for the click: ${/role === "primary"/.test(src("src/lib/reading/unit-promotion.ts")) ? "yes" : "NO - promotes every verified unit"}`);
const fill = src("src/components/practice/fill-blank-exercise.tsx");
console.log(`  Practice fill-in-the-blank: answer = saved canonical word (${/normalizeAnswer\(item\.word\)/.test(fill) ? "item.word" : "?"}); blank matches saved.word in the sentence, never sourceWord: ${/meaning\.word\.replace/.test(src("src/data/practice-session.ts")) && !/sourceWord/.test(src("src/data/practice-session.ts")) ? "yes (encountered form is ignored)" : "no"}`);
const mwPage = src("src/app/my-words/page.tsx");
console.log(`  My Words: groups by saved.word + POS; encountered form shown only for sourced (non-MW) items: ${/item\.source && \(/.test(mwPage) ? "yes" : "no"}`);
if (missing.size) console.log(`\nMISSING MW FIXTURES (rows may be incomplete): ${[...missing].join(", ")}`);

if (buildSource) {
  const out = {};
  for (const key of [...used].sort()) if (!(key in base)) out[key] = buildSource[key];
  writeFileSync(resolve(ROOT, CAPTURES), JSON.stringify(out));
  console.log(`\nWrote ${Object.keys(out).length} responses to ${CAPTURES}`);
}
if (jsonOut) writeFileSync(resolve(ROOT, jsonOut), JSON.stringify(rows.map((r) => ({ id: r.c.id, certainty: r.c.certainty, expected: r.c.expected, current: r.cur, saved: r.saved, dims: r.dims, probe: r.probe, info: r.info, error: r.error })), null, 1));

const gated = (d) => ["TARGET", "SURFACE_MISMATCH", "SOURCE_MISMATCH", "GLOSS_MISMATCH", "TRANSLATION_MISMATCH", "VI_MISSING"].includes(d.klass) && d.status === "FAIL";
const contractFailures = ok.filter((r) => r.dims.some(gated)).length;

console.log(`\nSTRICT RESULT: ${contractFailures === 0 ? "PASS" : "FAIL"}: ${contractFailures} of ${ok.length} rows violate a gated contract dimension (TARGET, SURFACE at Save and in Practice, SOURCE, GLOSS, exact-sense Vietnamese)${STRICT ? "" : "  [report mode: exit 0; bench:target:strict exits 1 on any violation]"}`);
process.exit(STRICT && contractFailures > 0 ? 1 : 0);
