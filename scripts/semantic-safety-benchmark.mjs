// Semantic Safety benchmark: audit-derived permanent regression evidence for Reading lookup.
//
//   npm run bench:safety               report (always exits 0)
//   npm run bench:safety:strict        exits 1 if ANY row violates a dimension (red until the repair batches land)
//   npm run bench:safety:regressions   exits 1 only for UNEXPECTED failures: a row without a `known` marker that fails,
//                                      or a `known` row that now passes (remove its marker)
//   node scripts/semantic-safety-benchmark.mjs --json out.json
//   node scripts/semantic-safety-benchmark.mjs --build-fixture <raw-capture-cache.json>
//       rebuilds benchmarks/semantic-safety/mw-captures.json from REAL Merriam-Webster responses (only the responses this
//       run touches that the other fixtures lack). Nothing is hand-authored.
//
// Offline and read-only: Merriam-Webster from captured fixtures, Wiktionary from the bounded subset, no network, no AI.
// The pipeline mirrors reading-session.tsx exactly (discovery -> promotion -> exact-unit lookup -> resolver) for a click AND
// for an explicit selected span. Context Support is deliberately NOT applied: the foundation must be right on its own.
//
// Dimensions (reported separately, never folded into one scalar):
//   TARGET_WRONG              the dictionary headword looked up is not the one the learner asked about
//   UNIT_PROMOTION_WRONG      a click promoted a unit the sentence does not use, or failed to promote a verified one
//   AUTO_SENSE_WRONG          a wrong exact sense is presented as `Meaning here` for a click
//   EXPLICIT_SELECTION_WRONG  an explicit span was turned into a wrong lexical unit / sense, or lacked honesty
//   CORRECT_SENSE_OMITTED     the sense the learner needs is lost between source, normalization, candidates or the chooser
//   SAVE_SCOPE_WRONG          what Add would save is a forbidden unit / sense
import { readFileSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
delete process.env.ANTHROPIC_API_KEY;
process.env.MERRIAM_WEBSTER_API_KEY = "fixture";

const args = process.argv.slice(2);
const STRICT = args.includes("--strict");
const REGRESSIONS = args.includes("--regressions");
const jsonOut = args.includes("--json") ? args[args.indexOf("--json") + 1] : null;
const buildSource = args.includes("--build-fixture") ? JSON.parse(readFileSync(args[args.indexOf("--build-fixture") + 1], "utf8")) : null;

const readJson = (path) => { try { return JSON.parse(readFileSync(resolve(ROOT, path), "utf8")); } catch { return {}; } };
const CAPTURES = "benchmarks/semantic-safety/mw-captures.json";
const base = {
  ...readJson("benchmarks/lexical/mw-raw.json"), ...readJson("benchmarks/lexical/mw-units.json"),
  ...readJson("benchmarks/semantic-target/mw-captures.json"), ...readJson("benchmarks/context-support/mw-captures.json"),
};
const captures = buildSource ? {} : readJson(CAPTURES);
const used = new Set();
const missing = new Set();
const rawOf = (key) => (key in base ? base[key] : buildSource ? buildSource[key] : captures[key]);
globalThis.fetch = async (url) => {
  const u = String(url);
  if (!u.includes("dictionaryapi.com/api/v3/references/learners/json/")) return new Response("[]", { status: 200 });
  const key = decodeURIComponent(u.split("/json/")[1].split("?")[0]).toLowerCase();
  const body = rawOf(key);
  if (body === undefined) { missing.add(key); throw new Error(`No captured Merriam-Webster response for "${key}"`); }
  used.add(key);
  return new Response(JSON.stringify(body), { status: 200 });
};

const href = (path) => pathToFileURL(resolve(ROOT, path)).href;
const mw = await import(href("src/lib/dictionary/mw.ts"));
const cs = await import(href("src/lib/reading/context-sense.ts"));
const fb = await import(href("src/lib/dictionary/fallback-wiktionary.ts"));
const { discoverLexicalUnits, discoverSelectionUnits } = await import(href("src/lib/dictionary/lexical-units.ts"));
const { promotableUnit, promotedTarget } = await import(href("src/lib/reading/unit-promotion.ts"));
const { lookupIntent } = await import(href("src/lib/reading/lookup-intent.ts"));
const { phraseSuggestions } = await import(href("src/lib/reading/phrase-assist.ts"));
const { instantiationUndecidable } = await import(href("src/lib/reading/unit-role.ts"));
const { outcomeForTarget, selectionClaimable } = await import(href("src/lib/reading/target-claim.ts"));
const { rankedChoices, MORE_SENSE_CHOICES } = await import(href("src/lib/reading/sense-choices.ts"));
const ses = await import(href("src/lib/reading/session.ts"));
const { SAFETY_CASES, GROUPS } = await import(href("benchmarks/semantic-safety/cases.mjs"));

// --- the Reading sentences, from the repository (all four passages) ---
const grab = (text, from, to) => [...text.slice(from, to).matchAll(/^\s+"([^"]{60,})",?\s*$/gm)].map((m) => m[1]);
const rp = readFileSync(resolve(ROOT, "src/data/reading-passages.ts"), "utf8");
const urbanSrc = readFileSync(resolve(ROOT, "src/data/urban-transport.tsx"), "utf8");
const citiesSrc = readFileSync(resolve(ROOT, "src/data/cities-congestion.ts"), "utf8");
const heatAt = rp.indexOf('slug: "urban-heat"'), aiAt = rp.indexOf('slug: "ai-and-learning"');
const sentences = [...grab(urbanSrc, urbanSrc.indexOf("export const paragraphs"), urbanSrc.length).slice(0, 4), ...grab(rp, heatAt, aiAt), ...grab(rp, aiAt, rp.length), ...grab(citiesSrc, citiesSrc.indexOf("paragraphs: ["), citiesSrc.indexOf("sourceNotes"))]
  .flatMap((p) => cs.splitSentences(p).map((s) => s.trim()));
// The fresh HOLDOUT passages (benchmarks/semantic-holdout) may also carry rows: they document audit failures, never tuning targets.
const { HOLDOUT_PASSAGES } = await import(href("benchmarks/semantic-holdout/passages.mjs"));
sentences.push(...HOLDOUT_PASSAGES.flatMap((p) => p.sentences));
const wordsOf = (s) => cs.sentenceWords(s).map((w) => w.toLowerCase());
const lower = (s) => String(s ?? "").toLowerCase();
const form = (s) => lower(s).split(/[-\s]+/).filter(Boolean).join(" ");

/** What reading-session.tsx computes for a click (first === last) or an explicit selection (first < last). */
const outForTarget = (surface, offer, out) => outcomeForTarget({ surface, canonical: offer.canonical, span: offer.span }, out);
async function simulate(sentence, first, last) {
  const intent = lookupIntent(sentence, first, last);
  const selection = { ...intent, sentence, wordIndex: intent.span[0] };
  const isClick = intent.span[0] === intent.span[1];
  // An explicit selection also asks whether independent evidence supports the exact-span unit (selectionSupported).
  const units = isClick ? await discoverLexicalUnits(sentence, intent.span[0]) : await discoverSelectionUnits(sentence, intent.span[0], intent.span[1]);
  const promoted = isClick ? promotableUnit(units, selection.wordIndex) : undefined;
  const target = (promoted ? promotedTarget(selection, promoted) : null) ?? selection;
  const isSpan = target.span[0] !== target.span[1];
  // reading-session.tsx: an explicit span that a DEFINED unit spans exactly is a lexical CANDIDATE. It is looked up as that
  // unit only when Wordly can support the unit; a candidate it cannot tell apart from ordinary syntax
  // (basis "instantiation-undecidable") is neither looked up nor given its identity: it is offered instead.
  const exactSpanUnit = isSpan ? units.find((u) => u.tier === "defined" && u.span[0] === target.span[0] && u.span[1] === target.span[1]) : undefined;
  const explicitSpan = isSpan && !target.canonical && !target.source && !target.phraseId;
  const undecidedUnit = explicitSpan && exactSpanUnit && !exactSpanUnit.spellingVariant && instantiationUndecidable(exactSpanUnit) ? exactSpanUnit : undefined;
  const exactUnit = undecidedUnit ? undefined : exactSpanUnit;
  // Explicit selection is surface intent, not unit identity: without independent support nothing is claimed (see target-claim.ts).
  const unclaimedSelection = explicitSpan && !promoted && !selectionClaimable(exactUnit);
  const explicitSelection = explicitSpan && !promoted;
  const lookupSelection = exactUnit && !target.canonical && !target.source && (exactUnit.canonical !== target.surface || exactUnit.source === "wiktionary")
    ? { ...target, canonical: exactUnit.canonical, ...(exactUnit.source === "wiktionary" ? { source: "wiktionary" } : {}) }
    : target;
  const query = lookupSelection.canonical ?? lookupSelection.surface;
  let entries = [];
  if (undecidedUnit) entries = [];
  else if (lookupSelection.source === "wiktionary") entries = await fb.lookupFallbackEntries(query);
  else { const r = await mw.lookupDictionaryForm(query); if ("entries" in r) entries = r.entries; }
  // What the panel offers as "Also here": for a click that was not promoted, the secondary units around it; for an explicit
  // span, the declined unit.
  const offers = isClick && !promoted
    ? phraseSuggestions(sentence, units.filter((u) => u.role !== "primary")).filter((s) => s.span[0] <= selection.wordIndex && selection.wordIndex <= s.span[1])
    : undecidedUnit ? phraseSuggestions(sentence, [undecidedUnit]) : [];
  // Deliberately opening an offer (pickSpan): the unit is looked up by its canonical form and resolved as usual.
  const inspected = [];
  for (const offer of offers) {
    const r = await mw.lookupDictionaryForm(offer.canonical);
    const ents = "entries" in r ? r.entries : [];
    const out = ents.length ? cs.resolveContextSenseOutcome({ surface: offer.canonical, sentence, wordIndex: offer.span[0], entries: ents }) : null;
    // What the panel may SHOW for the deliberately opened unit (the same function the session uses).
    const surface = lookupIntent(sentence, offer.span[0], offer.span[1])?.surface ?? offer.text;
    const shown = outForTarget(surface, offer, out);
    inspected.push({ offer, ids: out ? (out.status === "resolved" ? [out.primary, ...out.alternatives] : out.candidates).map((s) => s.id) : [], status: out?.status ?? "none", shown: shown?.status ?? "none" });
  }
  const rawOutcome = entries.length ? cs.resolveContextSenseOutcome({ surface: query, sentence, wordIndex: lookupSelection.wordIndex, entries }) : null;
  const outcome = outcomeForTarget(target, rawOutcome, { unclaimedSelection, explicitSelection });
  const candidates = outcome ? (outcome.status === "resolved" ? [outcome.primary, ...outcome.alternatives] : outcome.candidates) : [];
  const confident = outcome?.status === "resolved";
  // Every candidate the chooser can reach (the first few are shown, the rest on "Show more meanings"); nothing is dropped.
  const shown = outcome?.status === "uncertain" ? rankedChoices(outcome.candidates) : [];
  const saved = confident ? ses.savedItemFor(ses.sessionMeaningFor(target, outcome.primary, candidates.filter((s) => s.id !== outcome.primary.id)), "2026-01-01T00:00:00.000Z") : null;
  return {
    isClick, units, promoted, target, exactUnit, undecidedUnit, unclaimedSelection, offers, inspected, query, entries, outcome, candidates, confident, shown, saved,
    state: !outcome ? "NO_ENTRY" : confident ? (outcome.evidence > 0 ? "RESOLVED" : "RESOLVED_NO_EVIDENCE") : "UNCERTAIN",
    primaryId: confident ? outcome.primary.id : null,
    allSenses: cs.flattenSenses(entries),
  };
}

const rows = [];
for (const c of SAFETY_CASES) {
  const row = { c, fails: [], notes: [] };
  rows.push(row);
  const sentence = sentences.find((s) => s.includes(c.needle));
  if (!sentence) { row.error = "sentence not found"; continue; }
  const words = wordsOf(sentence);
  const needleWords = c.needle.toLowerCase().split(/\s+/).map((w) => w.replace(/[^a-z'’-]/g, ""));
  const start = words.findIndex((_, i) => needleWords.every((w, k) => words[i + k] === w));
  if (start < 0) { row.error = "needle words not found in the sentence"; continue; }
  const parts = c.text.toLowerCase().split(" ");
  const offset = needleWords.findIndex((_, i) => parts.every((p, k) => needleWords[i + k] === p));
  if (offset < 0) { row.error = `text "${c.text}" is not inside the needle`; continue; }
  const first = start + offset, last = first + parts.length - 1;
  row.sentence = sentence;
  const e = c.expect;
  const fail = (dim, detail) => row.fails.push({ dim, detail });
  try {
    const r = await simulate(sentence, first, last);
    row.r = r;
    const unitNow = r.promoted?.canonical ?? r.exactUnit?.canonical ?? null;
    row.today = r.isClick
      ? (r.promoted ? `PROMOTES \`${r.promoted.canonical}\`` : "standalone")
      : (r.exactUnit ? (r.unclaimedSelection ? `as text «${r.query}» (unit \`${r.exactUnit.canonical}\` reachable, not claimed)` : `as unit \`${r.exactUnit.canonical}\``) : r.undecidedUnit ? `as text «${r.query}» (unit \`${r.undecidedUnit.canonical}\` offered, not claimed)` : `as text «${r.query}»`);
    row.today += ` → ${r.state}${r.primaryId ? ` ${r.primaryId}` : ""}${r.outcome?.status === "uncertain" ? ` (${r.candidates.length} candidates)` : ""}`;

    // TARGET_WRONG
    if (r.isClick && e.targetQueries && !e.targetQueries.some((q) => form(q) === form(r.query))) fail("TARGET_WRONG", `looked up \`${r.query}\`, expected one of ${e.targetQueries.join(" | ")}`);

    // UNIT_PROMOTION_WRONG
    if (r.isClick) {
      if (e.forbidPromoted && r.promoted && e.forbidPromoted.some((u) => form(u) === form(r.promoted.canonical))) fail("UNIT_PROMOTION_WRONG", `promoted forbidden unit \`${r.promoted.canonical}\` [${r.promoted.basis}]`);
      if (e.mustPromote && !(r.promoted && form(r.promoted.canonical) === form(e.mustPromote))) fail("UNIT_PROMOTION_WRONG", `positive control: expected \`${e.mustPromote}\` to be promoted, got ${r.promoted ? `\`${r.promoted.canonical}\`` : "nothing"}`);
    }

    // Capability boundary: a unit Wordly cannot tell apart from ordinary syntax is discovered and reachable, never claimed.
    //   mustOffer     the unit is discovered, NOT promoted, offered as "Also here"; the learner's click/selection stays the surface
    //   inspectOffer  deliberately opening the offer reaches these exact senses of the larger unit (nothing is saved for them)
    if (e.mustOffer) {
      const dim = r.isClick ? "UNIT_PROMOTION_WRONG" : "EXPLICIT_SELECTION_WRONG";
      const offered = r.offers.find((o) => form(o.canonical) === form(e.mustOffer));
      const found = r.units.find((u) => u.tier === "defined" && form(u.canonical) === form(e.mustOffer));
      if (!found) fail("CORRECT_SENSE_OMITTED", `the lexical unit \`${e.mustOffer}\` is no longer discovered`);
      else if (found.role === "primary" || (r.promoted && form(r.promoted.canonical) === form(e.mustOffer))) fail(dim, `\`${e.mustOffer}\` was claimed as the primary target`);
      else if (!offered) fail(dim, `\`${e.mustOffer}\` is discovered but not offered as "Also here"`);
      if (r.isClick && r.promoted) fail(dim, `the click was replaced by \`${r.promoted.canonical}\``);
      if (!r.isClick && (r.exactUnit || r.target.canonical)) fail(dim, "the selection took the unit's identity");
      if (r.saved && form(r.saved.word) === form(e.mustOffer)) fail("SAVE_SCOPE_WRONG", `Add would save the larger unit \`${e.mustOffer}\``);
      row.notes.push(`${e.mustOffer}: discovered ${found ? `(${found.role}/${found.basis})` : "NO"}, offered ${offered ? "yes" : "NO"}`);
    }
    if (r.inspected.length && e.mustOffer) {
      const claimed = r.inspected.filter((i) => i.shown === "resolved");
      row.notes.push(`opened offer shows: ${r.inspected.map((i) => `${i.offer.canonical}=${i.shown}`).join(", ")}`);
      if (claimed.length) fail("AUTO_SENSE_WRONG", `deliberately opening the offer presents "${claimed[0].offer.canonical}" as resolved (Meaning here): a learner action raised confidence`);
    }
    if (e.inspectOffer) {
      const opened = r.inspected.find((i) => form(i.offer.canonical) === form(e.mustOffer ?? i.offer.canonical));
      for (const id of e.inspectOffer.senseIds) {
        const ok = Boolean(opened?.ids.includes(id));
        row.notes.push(`opening the offer reaches ${id}: ${ok ? "yes" : "NO"}`);
        if (!ok) fail("CORRECT_SENSE_OMITTED", `opening the offered unit does not reach ${id}`);
      }
    }

    // AUTO_SENSE_WRONG (click) / EXPLICIT_SELECTION_WRONG (select)
    const wrongSense = r.confident && e.forbidConfidentSenseIds?.includes(r.primaryId);
    if (r.isClick && wrongSense) fail("AUTO_SENSE_WRONG", `presented \`${r.primaryId}\` («${r.outcome.primary.definition.slice(0, 60)}») as the meaning here (evidence ${r.outcome.evidence})`);
    if (!r.isClick) {
      if (e.forbidUnit && (r.exactUnit || r.target.canonical) && e.forbidUnit.some((u) => form(u) === form(r.exactUnit?.canonical ?? r.query))) fail("EXPLICIT_SELECTION_WRONG", `the selected span became the unit \`${r.exactUnit?.canonical ?? r.query}\``);
      if (wrongSense) fail("EXPLICIT_SELECTION_WRONG", `presented \`${r.primaryId}\` («${r.outcome.primary.definition.slice(0, 60)}») as the meaning here`);
      if (e.noConfidentSense && r.confident) fail("EXPLICIT_SELECTION_WRONG", `a supported selection target was given a confident sense (${r.primaryId}) with no positive sense evidence`);
      if (e.honest && r.confident) fail("EXPLICIT_SELECTION_WRONG", `a compositional span was confidently resolved as «${r.outcome.primary.definition.slice(0, 60)}»`);
      if (e.honest && r.exactUnit && !r.unclaimedSelection) fail("EXPLICIT_SELECTION_WRONG", `a compositional span was given the lexical identity \`${r.exactUnit.canonical}\``);
      if (e.resolveUnit && !(r.exactUnit && form(r.exactUnit.canonical) === form(e.resolveUnit))) fail("EXPLICIT_SELECTION_WRONG", `positive control: expected the verified unit \`${e.resolveUnit}\`, got ${r.exactUnit ? `\`${r.exactUnit.canonical}\`` : "no unit"}`);
      if (e.constituents) {
        const lacking = [];
        for (const word of e.constituents) { const lookup = await mw.lookupDictionaryForm(word); if (!("entries" in lookup) || lookup.entries.length === 0) lacking.push(word); }
        row.notes.push(`constituent support: ${e.constituents.map((w) => `${w}:${lacking.includes(w) ? "none" : "yes"}`).join(" ")}`);
        if (lacking.length) fail("EXPLICIT_SELECTION_WRONG", `constituents without dictionary support: ${lacking.join(", ")}`);
      }
    }

    // CORRECT_SENSE_OMITTED: report every stage, fail when the sense is lost after the source
    if (e.coverage) {
      for (const id of e.coverage.senseIds) {
        const inNormalized = r.allSenses.some((s) => s.id === id);
        const rank = r.candidates.findIndex((s) => s.id === id);
        const inCandidates = rank >= 0;
        const topN = e.coverage.topN ?? 4;
        // Invariant (Batch 2E): a presentation limit must not make a retained plausible sense inaccessible. The chooser
        // shows the first `topN` and reveals more on request, so the sense must be REACHABLE; how many "Show more
        // meanings" steps it needs is reported, not failed.
        const reachableIds = r.shown.map((s) => s.id);
        const reachable = reachableIds.includes(id);
        const initially = reachableIds.slice(0, topN).includes(id);
        const position = reachableIds.indexOf(id) + 1;
        const steps = initially || !reachable ? 0 : Math.ceil((position - topN) / MORE_SENSE_CHOICES);
        const displayedIds = reachableIds.slice(0, topN);
        const displayed = reachable;
        const where = initially ? "shown first" : `reachable via ${steps} Show-more step${steps === 1 ? "" : "s"} (position ${position})`;
        const stage = `${id}: source+normalized ${inNormalized ? "yes" : "NO"} | resolver candidates ${inCandidates ? `yes (rank ${rank + 1} of ${r.candidates.length})` : "NO"} | chooser ${r.outcome?.status === "uncertain" ? (reachable ? where : "UNREACHABLE") : "n/a (not a chooser)"}`;
        row.coverage = { id, inNormalized, rank: rank + 1, candidates: r.candidates.length, displayed: r.outcome?.status === "uncertain" ? displayed : null, initiallyShown: initially, showMoreSteps: steps, displayedPos: displayedIds.map((s) => s.split(":").slice(1, 3).join("/")), stage };
        row.notes.push(stage, `displayed POS: ${row.coverage.displayedPos.join(", ") || "-"}`);
        if (!inNormalized) fail("CORRECT_SENSE_OMITTED", `${id} is missing after normalization`);
        else if (!inCandidates) fail("CORRECT_SENSE_OMITTED", `${id} was lost from the resolver's candidate set`);
        else if (r.outcome?.status === "uncertain" && !reachable) fail("CORRECT_SENSE_OMITTED", `${id} is candidate ${rank + 1} of ${r.candidates.length} but the chooser cannot reach it`);
        else if (r.outcome?.status === "uncertain" && reachableIds.length !== r.candidates.length) fail("CORRECT_SENSE_OMITTED", `the chooser reaches ${reachableIds.length} of ${r.candidates.length} candidates: a presentation limit dropped some`);
      }
    }
    if (e.rawSense) {
      const fragment = lower(e.rawSense.includes);
      const raw = JSON.stringify(rawOf(r.query) ?? []).toLowerCase();
      const inSource = raw.includes(fragment);
      const inNormalized = r.allSenses.some((s) => lower(s.definition).includes(fragment));
      row.notes.push(`source has «${e.rawSense.includes}…»: ${inSource ? "yes" : "NO"} | survives normalization: ${inNormalized ? "yes" : "NO"} (${r.allSenses.length} senses kept)`);
      if (inSource && !inNormalized) fail("CORRECT_SENSE_OMITTED", `the source sense «${e.rawSense.includes}…» is dropped by normalization (${r.allSenses.length} senses kept)`);
    }

    // SAVE_SCOPE_WRONG: what Add would save in the confident state
    if (r.saved) {
      const bad = (e.forbidConfidentSenseIds?.includes(r.saved.id)) || [...(e.forbidPromoted ?? []), ...(e.forbidUnit ?? [])].some((u) => form(u) === form(r.saved.word));
      if (bad) fail("SAVE_SCOPE_WRONG", `Add would save \`${r.saved.id}\` as \`${r.saved.word}\` (encountered «${r.saved.sourceWord}»)`);
    }
  } catch (error) {
    row.error = String(error.message ?? error);
  }
  row.verdict = row.error ? "ERROR" : row.fails.length === 0 ? (c.known ? "FIXED" : "PASS") : (c.known ? "KNOWN_FAIL" : "REGRESSION");
}

// ===================================================================== report =====
const pad = (s, n) => String(s).padEnd(n);
console.log("SEMANTIC SAFETY BENCHMARK  (audit-derived; expectations encode what must NEVER happen)\n");
console.log(pad("id", 26), pad("kind", 7), pad("verdict", 11), pad("today", 62), "failed dimensions");
for (const r of rows) {
  if (r.error) { console.log(pad(r.c.id, 26), pad(r.c.kind, 7), "ERROR", r.error); continue; }
  console.log(pad(r.c.id, 26), pad(r.c.kind, 7), pad(r.verdict, 11), pad(r.today.slice(0, 60), 62), [...new Set(r.fails.map((f) => f.dim))].join(", ") || "-");
}
const ok = rows.filter((r) => !r.error);
const DIMS = ["TARGET_WRONG", "UNIT_PROMOTION_WRONG", "AUTO_SENSE_WRONG", "EXPLICIT_SELECTION_WRONG", "CORRECT_SENSE_OMITTED", "SAVE_SCOPE_WRONG"];
console.log("\nDIMENSIONS (rows violating each; known = documents a confirmed audit failure, expected until repaired)");
for (const d of DIMS) {
  const hit = ok.filter((r) => r.fails.some((f) => f.dim === d));
  console.log(`  ${pad(d, 26)} ${pad(hit.length, 3)} rows   known ${hit.filter((r) => r.c.known).length}   UNEXPECTED ${hit.filter((r) => !r.c.known).length}   ${hit.map((r) => r.c.id).join(", ")}`);
}
console.log("\nFAILURE DETAIL");
for (const r of ok) for (const f of r.fails) console.log(`  ${pad(r.c.id, 24)} ${pad(f.dim, 25)} ${f.detail}`);

console.log("\nCHOOSER COVERAGE (source -> normalized -> resolver candidates -> displayed)");
for (const r of ok.filter((x) => x.coverage)) console.log(`  ${pad(r.c.id, 10)} ${r.coverage.stage}\n  ${pad("", 10)} displayed POS: ${r.coverage.displayedPos.join(", ") || "-"}`);
for (const r of ok.filter((x) => x.c.expect.rawSense)) console.log(`  ${pad(r.c.id, 10)} ${r.notes.find((n) => n.startsWith("source has"))}`);

const group = (g) => ok.filter((r) => r.c.group === g);
const pos = group("phrasal-syntax");
const negatives = group("false-promotion");
console.log("\nPHRASAL-VERB SYNTAX CONTROLS");
console.log(`  positive controls (must promote): ${pos.filter((r) => r.verdict === "PASS").length}/${pos.length} pass   ${pos.map((r) => `${r.c.id}:${r.verdict}`).join(" ")}`);
console.log(`  negative / compositional controls (must NOT promote): ${negatives.filter((r) => r.verdict === "PASS" || r.verdict === "FIXED").length}/${negatives.length} pass   ${negatives.map((r) => `${r.c.id}:${r.verdict}`).join(" ")}`);
console.log("  The fix must pass BOTH sides.");
const offered = rows.filter((r) => r.c.expect.mustOffer && !r.error);
console.log("\nOFFERED, NOT CLAIMED (a legitimate unit Wordly cannot tell from ordinary syntax: discovered, reachable, never the target)");
for (const r of offered) console.log(`  ${pad(r.c.id, 14)} ${pad(r.verdict, 7)} ${pad(r.c.kind, 7)} ${r.today}   [${r.notes.join("; ")}]`);

console.log("\nEXPLICIT SELECTION (A verified unit | B compositional | C overlaps a unit, context rejects | D no unit | E independent words)");
for (const r of group("explicit-selection")) console.log(`  ${pad(r.c.id, 26)} ${pad(r.verdict, 11)} ${r.today}${r.notes.length ? "   [" + r.notes.join("; ") + "]" : ""}`);

const count = (v) => rows.filter((r) => r.verdict === v).length;
console.log("\nSUMMARY");
console.log(`  rows ${rows.length}   PASS ${count("PASS")}   KNOWN_FAIL (audit-derived, expected) ${count("KNOWN_FAIL")}   REGRESSION (unexpected) ${count("REGRESSION")}   FIXED (remove marker) ${count("FIXED")}   ERROR ${count("ERROR")}`);
if (missing.size) console.log(`\nMISSING MW FIXTURES (rows incomplete): ${[...missing].join(", ")}`);

if (buildSource) {
  const out = {};
  for (const key of [...used].sort()) if (!(key in base)) out[key] = buildSource[key];
  writeFileSync(resolve(ROOT, CAPTURES), JSON.stringify(out));
  console.log(`\nWrote ${Object.keys(out).length} real responses to ${CAPTURES}`);
}
if (jsonOut) writeFileSync(resolve(ROOT, jsonOut), JSON.stringify(rows.map((r) => ({ id: r.c.id, group: r.c.group, known: r.c.known ?? null, verdict: r.verdict, today: r.today, fails: r.fails, notes: r.notes, error: r.error })), null, 1));

const anyFail = rows.some((r) => r.verdict === "KNOWN_FAIL" || r.verdict === "REGRESSION" || r.verdict === "ERROR");
const unexpected = rows.some((r) => r.verdict === "REGRESSION" || r.verdict === "FIXED" || r.verdict === "ERROR");
console.log(`\nSTRICT RESULT: ${anyFail ? "FAIL" : "PASS"}: ${ok.filter((r) => r.fails.length).length} of ${ok.length} rows violate a semantic-safety dimension (${count("KNOWN_FAIL")} are known audit failures, expected red until the repair batches)${STRICT ? "" : "  [report mode]"}`);
console.log(`REGRESSION RESULT: ${unexpected ? "FAIL" : "PASS"}: unexpected failures ${count("REGRESSION")}, fixed-but-still-marked ${count("FIXED")}, errors ${count("ERROR")}${REGRESSIONS ? "" : "  [report mode]"}`);
process.exit((STRICT && anyFail) || (REGRESSIONS && unexpected) ? 1 : 0);
