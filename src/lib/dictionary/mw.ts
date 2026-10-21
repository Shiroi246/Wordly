/**
 * Wordly Dictionary API v1 — Merriam-Webster Learner's Dictionary adapter.
 *
 * Server-side only. Calls the Merriam-Webster Learner's API using
 * MERRIAM_WEBSTER_API_KEY and normalizes the response into a small
 * Wordly-friendly shape.
 *
 * The API key never leaves the server and is never logged.
 */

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
}

export interface DictionaryMeaning {
  definition: string;
}

export interface DictionaryEntry {
  word: string;
  partOfSpeech: string;
  pronunciation: string | null;
  audio: string | null;
  meanings: DictionaryMeaning[];
}

export interface DictionaryNotFound {
  notFound: true;
  word: string;
  suggestions: string[];
}

export type DictionaryLookupResult = DictionaryEntry[] | DictionaryNotFound;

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

/** Remove the Merriam-Webster "{bc}" formatting token from a definition. */
function cleanDefinition(raw: string): string {
  return raw.replace("{bc}", "").trim();
}

function normalizeEntry(entry: MerriamEntry): DictionaryEntry {
  const shortDefs: string[] =
    entry.meta?.["app-shortdef"]?.def?.filter(
      (definition): definition is string => typeof definition === "string"
    ) ?? [];

  return {
    word: cleanHeadword(entry),
    partOfSpeech: entry.fl ?? "",
    pronunciation: entry.hwi?.prs?.[0]?.ipa ?? null,
    audio: entry.hwi?.prs?.[0]?.sound?.audio ?? null,
    meanings: shortDefs.map((definition) => ({
      definition: cleanDefinition(definition),
    })),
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

  const url = `${LEARNERS_API_BASE}/${encodeURIComponent(word)}?key=${apiKey}`;
  const response = await fetch(url);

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

  return entries.filter(isMerriamEntry).map(normalizeEntry);
}
