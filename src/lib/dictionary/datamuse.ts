/**
 * Datamuse collocation candidates.
 *
 * Server-side only. Datamuse output is candidate data: it is filtered into a
 * short list of phrases here, and any failure resolves to an empty list so it
 * can never break a Dictionary lookup.
 */

const DATAMUSE_URL = "https://api.datamuse.com/words";
const CANDIDATE_POOL = 20;
const MAX_COLLOCATIONS = 4;
const REQUEST_TIMEOUT_MS = 2500;
// Collocations rarely change; cache for 30 days.
const REVALIDATE_SECONDS = 60 * 60 * 24 * 30;

type Relation = "rel_jjb" | "rel_jja";

/** Datamuse relation per Merriam-Webster part of speech, and phrase order. */
const RELATIONS: Record<string, { relation: Relation; modifierFirst: boolean }> =
  {
    // Adjectives that commonly modify the noun: "large amount".
    noun: { relation: "rel_jjb", modifierFirst: true },
    // Nouns commonly modified by the adjective: "substantial amount".
    adjective: { relation: "rel_jja", modifierFirst: false },
  };

/** Crude singular key so "amount"/"amounts" count as the same candidate. */
function baseForm(word: string) {
  return word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
}

async function fetchCandidates(
  relation: Relation,
  word: string
): Promise<string[]> {
  try {
    const url = `${DATAMUSE_URL}?${relation}=${encodeURIComponent(word)}&max=${CANDIDATE_POOL}`;
    const response = await fetch(url, {
      next: { revalidate: REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) return [];

    const data: unknown = await response.json();
    if (!Array.isArray(data)) return [];

    return data
      .map((item) =>
        typeof item === "object" && item !== null
          ? (item as { word?: unknown }).word
          : undefined
      )
      .filter((value): value is string => typeof value === "string");
  } catch {
    return [];
  }
}

function filterCandidates(candidates: string[], headword: string): string[] {
  const headBase = baseForm(headword);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of candidates) {
    const candidate = raw.trim().toLowerCase();
    if (!/^[a-z]+(?:-[a-z]+)*$/.test(candidate)) continue;
    const base = baseForm(candidate);
    if (base === headBase || seen.has(base)) continue;
    seen.add(base);
    result.push(candidate);
  }

  return result;
}

/**
 * Start fetching collocations for every supported part of speech at once, so
 * the request can run alongside the Merriam-Webster lookup. Call the returned
 * function with the parts of speech MW actually returned; it never rejects.
 */
export function prefetchCollocations(
  word: string
): (partsOfSpeech: string[]) => Promise<string[]> {
  const headword = word.trim().toLowerCase();
  const pending = Object.fromEntries(
    Object.entries(RELATIONS).map(([pos, { relation }]) => [
      pos,
      fetchCandidates(relation, headword),
    ])
  );

  return async (partsOfSpeech) => {
    const supported = Array.from(new Set(partsOfSpeech)).filter(
      (pos) => pos in RELATIONS
    );
    const lists = await Promise.all(
      supported.map(async (pos) => {
        const { modifierFirst } = RELATIONS[pos];
        const candidates = filterCandidates(await pending[pos], headword);
        return candidates.map((candidate) =>
          modifierFirst ? `${candidate} ${headword}` : `${headword} ${candidate}`
        );
      })
    );

    // Interleave parts of speech so each contributes its best phrases first.
    const phrases = new Set<string>();
    const longest = Math.max(0, ...lists.map((list) => list.length));
    for (let i = 0; i < longest && phrases.size < MAX_COLLOCATIONS; i++) {
      for (const list of lists) {
        if (list[i] && phrases.size < MAX_COLLOCATIONS) phrases.add(list[i]);
      }
    }
    return Array.from(phrases);
  };
}
