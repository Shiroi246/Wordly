import { MOCK_WORD_ENTRY } from "@/data/mock-word";
import type { SavedWordItem } from "@/types/dictionary";

/**
 * My Words → Dictionary navigation for one displayed group (same headword + part of speech).
 *
 * Navigation is Wordly navigation whatever the definition's source: a saved item is an exact sense, so wherever it can be
 * opened we say which one. A group heading stands for the word, so it carries a `meaning` only when the group holds
 * exactly one saved meaning; with several, the heading stays word-level and each meaning gets its own exact route. An
 * external source's URL (Wiktionary) is source attribution only and is never a navigation target here: the Dictionary
 * renders that saved meaning itself from the saved item.
 */
export type DictionaryQuery = { word: string; meaning?: string };

export type GroupLinks = {
  /** Where the group headword goes inside Wordly. */
  heading: DictionaryQuery;
  /** Exact-sense routes, only for a group with several saved meanings (by saved id). */
  meaningRoutes: Record<string, DictionaryQuery>;
};

const FIXTURE_IDS = new Set(MOCK_WORD_ENTRY.meanings.map((meaning) => meaning.id));

/**
 * Whether the Dictionary can open this exact saved id. A saved external-source meaning is rendered from the saved item
 * (and wins over the preview fixture). Otherwise Merriam-Webster ids resolve through the entry, except for the preview
 * fixture word, which shows only its own ids: a foreign id there would hide the whole entry, so it stays word-level.
 */
function openableExactly(item: SavedWordItem): boolean {
  if (item.source) return true;
  if (item.word.trim().toLowerCase() === MOCK_WORD_ENTRY.word.toLowerCase()) return FIXTURE_IDS.has(item.id);
  return true;
}

export function groupDictionaryLinks(group: { word: string; meanings: SavedWordItem[] }): GroupLinks {
  if (group.meanings.length === 1) {
    const only = group.meanings[0];
    return { heading: openableExactly(only) ? { word: group.word, meaning: only.id } : { word: group.word }, meaningRoutes: {} };
  }
  const meaningRoutes: Record<string, DictionaryQuery> = {};
  for (const item of group.meanings) if (openableExactly(item)) meaningRoutes[item.id] = { word: group.word, meaning: item.id };
  return { heading: { word: group.word }, meaningRoutes };
}
