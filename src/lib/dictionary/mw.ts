/**
 * Wordly Dictionary API v1 — Merriam-Webster Learner's Dictionary adapter.
 *
 * Server-side only. Calls the Merriam-Webster Learner's API using
 * MERRIAM_WEBSTER_API_KEY and normalizes the response into a small
 * Wordly-friendly shape.
 *
 * The API key never leaves the server and is never logged.
 */

import { prefetchCollocations } from "./datamuse";
import { enrichDictionaryEntries } from "./enrichment";

interface MerriamHeadword {
  hw: string;
  prs?: Array<{
    ipa?: string;
    sound?: {
      audio?: string;
    };
  }>;
}

interface MerriamMeta {
  id: string;
  "app-shortdef"?: {
    def?: string[];
  };
}

interface MerriamEntry {
  meta: MerriamMeta;
  hwi: MerriamHeadword;
  fl: string;
  gram?: string;
  ins?: unknown;
  def?: unknown;
  dros?: unknown;
}

type Json = Record<string, unknown>;

export interface DictionaryMeaning {
  definition: string;
  /** Real MW example sentences for this sense (a few at most; the UI shows one). */
  examples: string[];
  /** Short grammar pattern MW attaches to the sense, e.g. "usually + of". */
  grammar?: string;
  /** Learner usage guidance MW attaches to the sense. */
  usageNotes?: string[];
  /** Phrasal verb this sense belongs to, e.g. "amount to". */
  phrase?: string;
  phraseType?: string;
  /** Vietnamese explanation of this sense; optional until enrichment exists. */
  definitionVi?: string;
  /** Sense-specific synonyms; empty or missing means none are offered. */
  synonyms?: string[];
}

export interface DictionaryEntry {
  word: string;
  partOfSpeech: string;
  pronunciation: string | null;
  audio: string | null;
  /** Grammar label for the entry, e.g. "count". */
  grammar?: string;
  /** Inflected forms, e.g. amounts, amounted, amounting. */
  inflections: string[];
  meanings: DictionaryMeaning[];
}

export interface DictionaryNotFound {
  notFound: true;
  word: string;
  suggestions: string[];
}

export interface DictionaryFound {
  entries: DictionaryEntry[];
  /** Page-level phrases such as "large amount"; empty when none are useful. */
  collocations: string[];
}

export type DictionaryLookupResult = DictionaryFound | DictionaryNotFound;

const LEARNERS_API_BASE =
  "https://www.dictionaryapi.com/api/v3/references/learners/json";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMerriamEntry(value: unknown): value is MerriamEntry {
  if (!isPlainObject(value)) return false;
  const entry = value as unknown as MerriamEntry;
  return (
    typeof entry.meta?.id === "string" ||
    typeof entry.hwi?.hw === "string"
  );
}

/**
 * Return the learner-facing headword.
 * meta.id may carry a homograph suffix such as ":1"; hwi.hw may carry "*"
 * syllable markers. Prefer meta.id, fall back to cleaned hwi.hw.
 */
function cleanHeadword(entry: MerriamEntry): string {
  const metaId = entry.meta?.id ?? "";
  const base = metaId.split(":")[0]?.trim();
  if (base) return base;

  return (entry.hwi?.hw ?? "").replace(/\*/g, "").trim();
}

/** Strip Merriam-Webster markup tokens, keeping the words inside formatting tags. */
function cleanDefinition(raw: string): string {
  return raw
    .replace(/^\s*\{bc\}\s*/, "")
    .replace(/\{bc\}/g, ": ")
    .replace(/\{ldquo\}/g, "“")
    .replace(/\{rdquo\}/g, "”")
    .replace(/\{(?:a_link|d_link|i_link|et_link|mat|sx|dxt)\|([^|}]*)[^}]*\}/g, "$1")
    .replace(/\{[^}]*\}/g, "")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** Collect cleaned `t` strings from a MW `vis` array. */
function visExamples(vis: unknown): string[] {
  return asArray(vis)
    .map((item) => (isPlainObject(item) ? item.t : undefined))
    .filter((t): t is string => typeof t === "string")
    .map(cleanDefinition)
    .filter(Boolean);
}

/** Join the "text" segments of a MW paragraph-like array (`pt`, `uns` group). */
function textSegments(segments: unknown): string {
  return cleanDefinition(
    asArray(segments)
      .map((segment) =>
        Array.isArray(segment) &&
        segment[0] === "text" &&
        typeof segment[1] === "string"
          ? segment[1]
          : ""
      )
      .join(" ")
  );
}

const MAX_EXAMPLES = 3;

/** Turn one MW sense object into a Wordly meaning, or null when unusable. */
function parseSense(sense: Json): DictionaryMeaning | null {
  let definition = "";
  const examples: string[] = [];
  let grammar: string | undefined;

  for (const part of asArray(sense.dt)) {
    if (!Array.isArray(part)) continue;
    const [kind, value] = part;
    if (kind === "text" && typeof value === "string") {
      definition = cleanDefinition(`${definition} ${value}`);
    } else if (kind === "vis") {
      examples.push(...visExamples(value));
    } else if (kind === "uns" && !grammar) {
      // Usage-note group such as "usually + of"; keep only its short text.
      const note = asArray(value)
        .map((group) => textSegments(group))
        .find(Boolean);
      if (note) grammar = note;
    }
  }

  if (!definition) return null;

  const usageNotes = asArray(sense.usages)
    .map((usage) => (isPlainObject(usage) ? textSegments(usage.pt) : ""))
    .filter(Boolean);

  const meaning: DictionaryMeaning = {
    definition,
    examples: examples.slice(0, MAX_EXAMPLES),
  };
  if (grammar) meaning.grammar = grammar;
  if (usageNotes.length > 0) meaning.usageNotes = usageNotes;
  return meaning;
}

/** Walk a MW `sseq`, tolerating "sense", "bs" and "pseq" wrappers. */
function collectSenses(items: unknown, out: Json[]) {
  for (const item of asArray(items)) {
    if (!Array.isArray(item)) continue;
    const [kind, value] = item;
    if (kind === "sense" && isPlainObject(value)) {
      out.push(value);
    } else if (
      kind === "bs" &&
      isPlainObject(value) &&
      isPlainObject(value.sense)
    ) {
      out.push(value.sense);
    } else if (kind === "pseq") {
      collectSenses(value, out);
    } else if (Array.isArray(kind)) {
      // sseq entries are themselves arrays of [kind, value] pairs.
      collectSenses(item, out);
    }
  }
}

function parseDefBlocks(defBlocks: unknown): DictionaryMeaning[] {
  const senses: Json[] = [];
  for (const block of asArray(defBlocks)) {
    if (isPlainObject(block)) collectSenses(block.sseq, senses);
  }
  return senses
    .map(parseSense)
    .filter((meaning): meaning is DictionaryMeaning => meaning !== null);
}

/** Sense-level meanings from the entry's own senses, then its phrasal verbs. */
function parseRichMeanings(entry: MerriamEntry): DictionaryMeaning[] {
  const meanings = parseDefBlocks(entry.def);

  for (const phrase of asArray(entry.dros)) {
    // Idioms are deferred; only explicit phrasal verbs are surfaced.
    if (!isPlainObject(phrase) || phrase.gram !== "phrasal verb") continue;
    if (typeof phrase.drp !== "string") continue;
    const label = cleanDefinition(phrase.drp);
    for (const meaning of parseDefBlocks(phrase.def)) {
      meanings.push({ ...meaning, phrase: label, phraseType: "phrasal verb" });
    }
  }

  return meanings;
}

function parseInflections(ins: unknown): string[] {
  const forms = asArray(ins)
    .map((item) => (isPlainObject(item) ? item.if : undefined))
    .filter((form): form is string => typeof form === "string")
    .map((form) => form.replace(/\*/g, "").trim())
    .filter(Boolean);
  return Array.from(new Set(forms));
}

/** Merriam-Webster pronunciations may already include "/" delimiters. */
function cleanPronunciation(raw: string | undefined): string | null {
  const ipa = raw?.replace(/^\/+|\/+$/g, "").trim();
  return ipa ? ipa : null;
}

/** Build the documented Merriam-Webster audio URL from an audio file name. */
function audioUrl(audio: string | undefined): string | null {
  if (!audio) return null;
  const subdir = audio.startsWith("bix")
    ? "bix"
    : audio.startsWith("gg")
      ? "gg"
      : /^[a-z]/i.test(audio)
        ? audio.charAt(0).toLowerCase()
        : "number";
  return `https://media.merriam-webster.com/audio/prons/en/us/mp3/${subdir}/${encodeURIComponent(audio)}.mp3`;
}

function normalizeEntry(entry: MerriamEntry): DictionaryEntry {
  const shortDefs: string[] =
    entry.meta?.["app-shortdef"]?.def?.filter(
      (definition): definition is string => typeof definition === "string"
    ) ?? [];

  const richMeanings = parseRichMeanings(entry);
  // Fall back to the short definitions when rich parsing finds nothing.
  const meanings: DictionaryMeaning[] =
    richMeanings.length > 0
      ? richMeanings
      : shortDefs
          .map(cleanDefinition)
          .filter(Boolean)
          .map((definition) => ({ definition, examples: [] }));

  return {
    word: cleanHeadword(entry),
    partOfSpeech: entry.fl ?? "",
    pronunciation: cleanPronunciation(entry.hwi?.prs?.[0]?.ipa),
    audio: audioUrl(entry.hwi?.prs?.[0]?.sound?.audio),
    ...(typeof entry.gram === "string" && entry.gram
      ? { grammar: entry.gram }
      : {}),
    inflections: parseInflections(entry.ins),
    meanings,
  };
}

/**
 * Look up a word in the Merriam-Webster Learner's Dictionary and normalize
 * the result. Throws when the service is misconfigured or unavailable so the
 * route layer can return a clean server error.
 */
export async function lookupDictionaryWord(
  word: string
): Promise<DictionaryLookupResult> {
  const apiKey = process.env.MERRIAM_WEBSTER_API_KEY;
  if (!apiKey) {
    throw new Error("Dictionary service is not configured.");
  }

  // Datamuse starts alongside MW; it never rejects and is only read on success.
  const collocationsFor = prefetchCollocations(word);

  const url = `${LEARNERS_API_BASE}/${encodeURIComponent(word)}?key=${apiKey}`;
  // Next caches the upstream response for a day; the key stays server-side.
  const response = await fetch(url, { next: { revalidate: 86400 } });

  if (!response.ok) {
    throw new Error(`Dictionary API responded with status ${response.status}`);
  }

  const data: unknown = await response.json();

  // Merriam-Webster returns spelling suggestions (string[]) instead of entry
  // objects when a word is not found. Surface them as a normalized result.
  if (Array.isArray(data) && data.every((item) => typeof item === "string")) {
    return {
      notFound: true,
      word,
      suggestions: data,
    };
  }

  const entries = Array.isArray(data) ? data : [data];

  // Merriam-Webster also returns related entries (e.g. "much" or "target" for
  // "amount"). Keep only entries whose headword is exactly the searched word;
  // every matching part of speech is kept.
  const target = word.trim().toLowerCase();
  const exactEntries = entries
    .filter(isMerriamEntry)
    .filter((entry) => cleanHeadword(entry).toLowerCase() === target)
    .map(normalizeEntry);

  if (exactEntries.length === 0) {
    return { notFound: true, word, suggestions: [] };
  }

  // Enrichment never rejects; it falls back to the MW entries on any failure.
  const [collocations, enrichedEntries] = await Promise.all([
    collocationsFor(exactEntries.map((entry) => entry.partOfSpeech)),
    enrichDictionaryEntries(exactEntries),
  ]);

  return { entries: enrichedEntries, collocations };
}
