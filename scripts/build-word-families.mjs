/**
 * Build Wordly's word-family index from the BAWF curated CSV.
 *
 * Build-time only; never imported by app code. Reads the raw CSV and writes a
 * compact JSON index. The raw CSV is not copied into the app. No AI is used,
 * and the output is deterministic for a given input.
 *
 * The index has two parts:
 * - families: baseword -> learner-facing derivational relatives, with POS.
 * - members:  exact lemma word -> the BAWF families that contain it.
 * Families are never linked through Greek/Latin roots or GPT_Root.
 *
 * Usage:
 *   node scripts/build-word-families.mjs [path/to/BAWF.csv]
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_INPUT = "C:/Users/phuch/Downloads/BAWF-test.csv";
const OUTPUT = join(
  dirname(fileURLToPath(import.meta.url)),
  "../src/lib/dictionary/word-families.generated.json"
);

// Zipf 3.0 is about one occurrence per million words. Rarer derivatives are
// usually too specialized for learner-facing word families.
const MIN_ZIPF = 3.0;

// Prefixes that always mark a negative or reversed variant (uncreative, nonresponse).
const NEGATIVE_PREFIXES = new Set(["un", "non", "anti", "dis"]);
// Prefixes that mark a negative variant only when the rest of the word is
// itself a BAWF word (insignificant -> significant). Otherwise the prefix is
// part of the root (important, importance).
const CONDITIONAL_NEGATIVE_PREFIXES = new Set(["in", "im", "ir", "il"]);

// Last-suffix POS, used when BAWF's own suffix meaning is not in MEANING_POS.
const SUFFIX_POS = {
  noun: ["ion", "tion", "sion", "ity", "ness", "or", "er", "ment", "ance", "ence", "ship", "hood", "dom", "age", "ant", "sis"],
  adjective: ["ive", "al", "ous", "ful", "able", "ible", "ic", "ish", "less", "ent", "ious"],
  adverb: ["ly"],
  verb: ["ize", "ise", "ify", "en"],
};
const POS_BY_SUFFIX = new Map(
  Object.entries(SUFFIX_POS).flatMap(([pos, suffixes]) =>
    suffixes.map((suffix) => [suffix, pos])
  )
);

// BAWF's own suffix meaning labels, mapped to POS. Preferred over the code map
// because one code can carry different roles ("ant" is adjective in
// important, noun in respondent).
const MEANING_POS = new Map([
  ["action or process; result", "noun"],
  ["state or quality", "noun"],
  ["person who does", "noun"],
  ["belief or practice", "noun"],
  ["relating to", "adjective"],
  ["full of; characterized by", "adjective"],
  ["in the manner of", "adverb"],
  ["to make or become", "verb"],
]);

// Specialized belief or person forms (creationism, creationist) are excluded.
const EXCLUDED_SUFFIXES = new Set(["ism", "ist"]);

/** RFC 4180 CSV parser: quoted fields, escaped quotes, and embedded newlines. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}

/** Map a CSV row to an object keyed by header name. */
function toRecords(rows) {
  const [header, ...body] = rows;
  return body.map((cells) =>
    Object.fromEntries(header.map((name, index) => [name, cells[index] ?? ""]))
  );
}

const normalize = (value) => (value ?? "").trim().toLowerCase();

const inputPath = process.argv[2] ?? DEFAULT_INPUT;
const records = toRecords(parseCsv(readFileSync(inputPath, "utf8")));

const stats = {
  rows: records.length,
  baseDerivedRows: 0,
  notLemma: 0,
  negativePrefix: 0,
  sameMorphologyAsBase: 0,
  notDerived: 0,
  excludedSuffix: 0,
  lowFrequency: 0,
  kept: 0,
};

// Every BAWF word, for the conditional-negative remainder check.
const allWords = new Set(records.map((record) => normalize(record.Word)));

// Suffix codes of each baseword's own row, e.g. signify -> ["ify"].
const baseSuffixCodes = new Map();
for (const record of records) {
  const word = normalize(record.Word);
  if (word && word === normalize(record.Baseword) && !baseSuffixCodes.has(word)) {
    baseSuffixCodes.set(word, suffixCodes(record).join(" "));
  }
}

/** Derivational suffix codes in order, e.g. ["ive", "ly"]. */
function suffixCodes(record) {
  const codes = [];
  for (let n = 1; n <= 6; n++) {
    const value = normalize(record[`Suffix_${n}`]);
    if (value) codes.push(value);
  }
  return codes;
}

/** Last suffix code with BAWF's meaning label when one exists. */
function lastSuffix(record) {
  let found = null;
  for (let n = 1; n <= 6; n++) {
    const code = normalize(record[`Suffix_${n}`]);
    if (code) {
      found = { code, meaning: normalize(record[`Suffix_${n}_Meaning`]) };
    }
  }
  return found;
}

/** A prefix marks a negative variant only by the rules above. */
function isNegativeVariant(record, word) {
  const prefix = normalize(record.Prefix_1);
  if (!prefix) return false;
  if (NEGATIVE_PREFIXES.has(prefix)) return true;
  if (CONDITIONAL_NEGATIVE_PREFIXES.has(prefix)) {
    // BAWF writes assimilated prefixes as im-/il-/ir-, but the word is spelled
    // in-/im-/ir-/il- before b, p, l, r. Match the spelling, then check the rest.
    const spelled = word.slice(0, 2);
    return CONDITIONAL_NEGATIVE_PREFIXES.has(spelled) && allWords.has(word.slice(2));
  }
  return false;
}

/** POS from BAWF's suffix label first, then the suffix code. */
function posFor(last, word) {
  // BAWF splits the -ly adverb "possibly" as stem + "y" with an adjective label.
  if (last.code === "y" && word.endsWith("ly")) return "adverb";
  return MEANING_POS.get(last.meaning) ?? POS_BY_SUFFIX.get(last.code) ?? null;
}

/** Keep a row only when it is a learner-facing derivational relative. */
function toRelative(record) {
  const base = normalize(record.Baseword);
  const word = normalize(record.Word);
  const lemma = normalize(record.FLemma);
  if (!base || !word || word === base) return null;
  stats.baseDerivedRows++;

  // Surface inflections (creations -> creation) are represented by their lemma row.
  if (lemma !== word) {
    stats.notLemma++;
    return null;
  }
  if (isNegativeVariant(record, word)) {
    stats.negativePrefix++;
    return null;
  }

  const codes = suffixCodes(record);
  if (codes.length === 0) {
    stats.notDerived++;
    return null;
  }
  // Same suffixes as the baseword (signifies -> signify) add no new lexical
  // item; they are inflections of the baseword.
  if (baseSuffixCodes.get(base) === codes.join(" ")) {
    stats.sameMorphologyAsBase++;
    return null;
  }

  const last = lastSuffix(record);
  if (EXCLUDED_SUFFIXES.has(last.code)) {
    stats.excludedSuffix++;
    return null;
  }
  const pos = posFor(last, word);
  if (!pos) {
    stats.excludedSuffix++;
    return null;
  }
  const zipf = Number(record.Word_frq_Zipf);
  if (!Number.isFinite(zipf) || zipf < MIN_ZIPF) {
    stats.lowFrequency++;
    return null;
  }

  stats.kept++;
  return { base, word, pos, zipf };
}

// Membership uses every lemma row, regardless of learner filters: a searched
// word is identified by family membership, and only the relatives are filtered.
const families = new Map(); // base -> Map(word -> relative)
const members = new Map(); // word -> Set(base)

for (const record of records) {
  const base = normalize(record.Baseword);
  const word = normalize(record.Word);
  const lemma = normalize(record.FLemma);
  if (!base || !word) continue;

  if (lemma === word && word !== base) {
    if (!members.has(word)) members.set(word, new Set());
    members.get(word).add(base);
  }

  const relative = toRelative(record);
  if (relative) {
    if (!families.has(relative.base)) families.set(relative.base, new Map());
    const family = families.get(relative.base);
    if (!family.has(relative.word)) family.set(relative.word, relative);
  }
}

const familyIndex = {};
for (const base of [...families.keys()].sort()) {
  familyIndex[base] = [...families.get(base).values()]
    .sort((a, b) => b.zipf - a.zipf || a.word.localeCompare(b.word))
    .map(({ word, pos, zipf }) => [word, pos, Math.round(zipf * 100) / 100]);
}

/**
 * Families for a searched word: the families it is an exact member of, plus
 * its own family when it is a BAWF baseword. No Greek/Latin or GPT_Root
 * linking, so separate families are never merged.
 * Mirrors getWordFamily() in src/lib/dictionary/word-family.ts; keep in sync.
 */
function resolveFamilyKeys(word, memberBases) {
  const keys = new Set(memberBases);
  if (Object.hasOwn(familyIndex, word)) keys.add(word);
  return keys;
}

/** A member word is kept only when it resolves to at least one relative. */
function resolvesToRelative(word, keys) {
  for (const key of keys) {
    const relatives = Object.hasOwn(familyIndex, key) ? familyIndex[key] : [];
    if (relatives.some(([relative]) => relative !== word)) return true;
  }
  return false;
}

// Membership is pruned to words that would return something.
const memberIndex = {};
for (const word of [...members.keys()].sort()) {
  const bases = [...members.get(word)].sort();
  if (resolvesToRelative(word, resolveFamilyKeys(word, bases))) {
    memberIndex[word] = bases;
  }
}

const artifact = {
  version: 4,
  source: "BAWF curated dataset (derivational families)",
  filters: {
    minZipf: MIN_ZIPF,
    negativePrefixes: [...NEGATIVE_PREFIXES],
    conditionalNegativePrefixes: [...CONDITIONAL_NEGATIVE_PREFIXES],
    excludedSuffixes: [...EXCLUDED_SUFFIXES],
    inflections: "excluded: non-lemma rows, rows with no derivational suffix, rows with the baseword's suffixes",
    linking: "exact membership and own baseword only; no root linking",
  },
  families: familyIndex,
  members: memberIndex,
};

writeFileSync(OUTPUT, `${JSON.stringify(artifact)}\n`);

console.log(`Input rows: ${stats.rows}`);
console.log(`Rows with a baseword other than the headword: ${stats.baseDerivedRows}`);
console.log(`  not a lemma row (surface inflection): ${stats.notLemma}`);
console.log(`  negative/reversal prefix: ${stats.negativePrefix}`);
console.log(`  no derivational suffix (ordinary inflection): ${stats.notDerived}`);
console.log(`  same suffixes as baseword (inflection): ${stats.sameMorphologyAsBase}`);
console.log(`  excluded or unmapped suffix: ${stats.excludedSuffix}`);
console.log(`  below Zipf ${MIN_ZIPF}: ${stats.lowFrequency}`);
console.log(`Kept relatives: ${stats.kept}`);
console.log(`Families: ${Object.keys(familyIndex).length}`);
console.log(`Member words: ${Object.keys(memberIndex).length}`);
console.log(`Written: ${OUTPUT}`);
