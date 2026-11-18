"use client";

import { useEffect, useState } from "react";
import type { DerivedFormMatch, DictionaryEntry, DictionaryLookupResult } from "@/lib/dictionary/mw";
import { flattenSenses, resolveContextSenseOutcome, type ContextSenseOutcome, type ReadingSense } from "@/lib/reading/context-sense";
import type { WordSpan } from "@/lib/reading/sentence";

export interface WordSelection {
  /** What the Reading contains for this lookup, as written (lowercased): "taken place". Shown to the learner. */
  surface: string;
  /**
   * The dictionary form of the lexical unit ("take place"). This is the lookup query; `surface` is never replaced
   * by it. Set for a unit MW itself defines when it differs from `surface`, and ALWAYS for a unit the learner
   * deliberately opened from an offer ("Also here"), so that choice is distinguishable from a raw selection.
   */
  canonical?: string;
  /** Set only when the unit comes from the fallback source (Wiktionary); absent means Merriam-Webster. */
  source?: "wiktionary";
  sentence: string;
  wordIndex: number;
  /** Words the click covers: [i, i] for one word, a longer range for a phrase. */
  span: WordSpan;
  /** Set when the click landed inside a controlled phrase unit. */
  phraseId?: string;
  /** Stable DOM anchor for returning the learner to the word after lookup. */
  anchorId?: string;
}

/**
 * Senses supplied for an MW gap (`meaningAvailability`) establish that a meaning EXISTS for the word, not which one this
 * sentence uses. They bypass the resolver (ranking and confidence are untouched) and are always the neutral `Meanings`
 * list: one source sense is availability, not `Meaning here`. The learner's pick is learner-selected.
 */
export function outcomeFor(data: { entries: DictionaryEntry[]; meaningAvailability?: string }, input: { surface: string; sentence: string; wordIndex: number }): ContextSenseOutcome | null {
  if (data.meaningAvailability === "wiktionary-gap") {
    const candidates = flattenSenses(data.entries);
    return candidates.length > 0 ? { status: "uncertain", reason: "weak-sense-evidence", candidates, lemmaResolved: true } : null;
  }
  return resolveContextSenseOutcome({ ...input, entries: data.entries });
}

type Loaded ={ key: string; outcome: ContextSenseOutcome | null; derived: DerivedFormMatch | null; senses: ReadingSense[]; error: boolean };

/** Looks up the clicked form (or its canonical unit) and resolves its contextual sense. Pass null to do nothing. */
export function useContextualSense(selection: WordSelection | null) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const query = selection ? selection.canonical ?? selection.surface : undefined;
  const fallbackSource = selection?.source;
  const sentence = selection?.sentence;
  const wordIndex = selection?.wordIndex;
  const key = query === undefined ? null : `${fallbackSource ?? "mw"}|${query}|${wordIndex}|${sentence}|${attempt}`;

  useEffect(() => {
    if (key === null || query === undefined || sentence === undefined || wordIndex === undefined) return;
    const controller = new AbortController();
    fetch(`/api/dictionary/${encodeURIComponent(query)}?${fallbackSource === "wiktionary" ? "wikt" : "form"}=1`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Lookup unavailable");
        const data = await response.json();
        if (data.error || data.fallbackUnavailable || data.sourceUnavailable) throw new Error("Lookup unavailable");
        return data;
      })
      .then((data: DictionaryLookupResult | { error: string }) => ({
        error: false,
        senses: "entries" in data ? flattenSenses(data.entries) : [],
        outcome: "entries" in data ? outcomeFor(data, { surface: query, sentence, wordIndex }) : null,
        // A word MW lists only as a run-on of another entry: known, but with no meaning of its own.
        derived: "notFound" in data ? data.derived ?? null : null,
      }))
      .catch(() => ({ outcome: null, derived: null, senses: [], error: true }))
      .then(({ outcome, derived, senses, error }) => {
        if (!controller.signal.aborted) setLoaded({ key, outcome, derived, senses, error });
      });
    return () => controller.abort();
  }, [key, query, fallbackSource, sentence, wordIndex]);

  const ready = key !== null && loaded?.key === key;
  return { senses: ready ? loaded.senses : [], error: ready && loaded.error, retry: () => setAttempt((value) => value + 1), loading: key !== null && !ready, outcome: ready ? loaded.outcome : null, derived: ready ? loaded.derived : null };
}
