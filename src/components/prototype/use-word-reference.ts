"use client";

import { useEffect, useState } from "react";
import type { DictionaryEntry, DictionaryLookupResult } from "@/lib/dictionary/mw";
import type { WordFamilyItem } from "@/lib/dictionary/word-family";

/**
 * Reference-only lookups for the Reading panel. Both are independent of
 * contextual-sense resolution: they never decide which meaning the learner met.
 */

type Loaded<T> = { key: string; value: T };

function useKeyedFetch<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>, empty: T): { value: T; loading: boolean } {
  const [loaded, setLoaded] = useState<Loaded<T> | null>(null);

  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    load(controller.signal)
      .catch(() => empty)
      .then((value) => {
        if (!controller.signal.aborted) setLoaded({ key, value });
      });
    return () => controller.abort();
    // `load` and `empty` are recreated each render; the key identifies the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const ready = key !== null && loaded?.key === key;
  return { value: ready ? loaded.value : empty, loading: key !== null && !ready };
}

const NO_FAMILY: WordFamilyItem[] = [];

/** Dictionary-index relatives of a headword; empty when none are known. */
export function useWordFamily(headword: string | null): WordFamilyItem[] {
  return useKeyedFetch(
    headword,
    (signal) =>
      fetch(`/api/dictionary/${encodeURIComponent(headword ?? "")}?family=1`, { signal })
        .then((response) => response.json())
        .then((data: { family?: WordFamilyItem[] }) => data.family ?? NO_FAMILY),
    NO_FAMILY
  ).value;
}

const NO_ENTRIES: DictionaryEntry[] | null = null;

/** The dictionary meanings of one word, for inspecting a family member. Null while loading or when not found. */
export function useReferenceEntries(word: string | null): { entries: DictionaryEntry[] | null; loading: boolean } {
  const { value, loading } = useKeyedFetch<DictionaryEntry[] | null>(
    word,
    (signal) =>
      fetch(`/api/dictionary/${encodeURIComponent(word ?? "")}?form=1`, { signal })
        .then((response) => response.json())
        .then((data: DictionaryLookupResult | { error: string }) => ("entries" in data ? data.entries : NO_ENTRIES)),
    NO_ENTRIES
  );
  return { entries: value, loading };
}
