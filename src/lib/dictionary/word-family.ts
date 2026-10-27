/**
 * Local lookup for Wordly's generated word-family index.
 *
 * Server-side use only. The index is built offline by
 * scripts/build-word-families.mjs from the BAWF curated CSV. Lookup is exact
 * and deterministic: no fuzzy matching, no AI, and nothing invented. Families
 * are linked only through exact membership and BAWF basewords, never through
 * shared Greek/Latin roots. Missing coverage returns an empty list.
 */

import generated from "./word-families.generated.json";

export type WordFamilyPartOfSpeech = "noun" | "verb" | "adjective" | "adverb";

export interface WordFamilyItem {
  word: string;
  partOfSpeech: WordFamilyPartOfSpeech;
}

type Relative = [string, WordFamilyPartOfSpeech, number];

const index = generated as unknown as {
  families: Record<string, Relative[]>;
  members: Record<string, string[]>;
};

const MAX_RELATIVES = 6;

function hasOwn(record: object, key: string): boolean {
  return Object.hasOwn(record, key);
}

/**
 * Derivational relatives for a searched word, or [] when none are useful.
 *
 * 1. Families the exact word is a member of, plus its own family when the
 *    word is a BAWF baseword.
 * 2. Relatives from those families, minus the searched word, deduplicated,
 *    ranked by frequency, and capped at 6.
 */
export function getWordFamily(headword: string): WordFamilyItem[] {
  const word = headword.trim().toLowerCase();
  if (!word) return [];

  const families = new Set<string>(
    hasOwn(index.members, word) ? index.members[word] : []
  );
  if (hasOwn(index.families, word)) families.add(word);

  const relatives = new Map<string, Relative>();
  for (const family of families) {
    for (const relative of index.families[family] ?? []) {
      const [relativeWord] = relative;
      if (relativeWord === word || relatives.has(relativeWord)) continue;
      relatives.set(relativeWord, relative);
    }
  }

  return [...relatives.values()]
    .sort((a, b) => b[2] - a[2] || a[0].localeCompare(b[0]))
    .slice(0, MAX_RELATIVES)
    .map(([relativeWord, partOfSpeech]) => ({
      word: relativeWord,
      partOfSpeech,
    }));
}
