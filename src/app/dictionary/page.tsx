"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { Navbar, LAST_DICTIONARY_KEY } from "@/components/navbar";
import { SearchBar } from "@/components/dictionary/search-bar";
import { WordHeader } from "@/components/dictionary/word-header";
import { MeaningItem } from "@/components/dictionary/meaning-item";
import { SavedSourceRecovery } from "@/components/dictionary/saved-source-recovery";
import {
  ApiEntry,
  capitalizeFirst,
} from "@/components/dictionary/api-entry";
import { newIdCounters, placeMeanings } from "@/lib/dictionary/note-senses";
import { Collocations } from "@/components/dictionary/collocations";
import { WordConnections } from "@/components/dictionary/word-connections";
import { Synonyms } from "@/components/dictionary/synonyms";
import { MOCK_WORD_ENTRY } from "@/data/mock-word";
import { addSavedWordDefinitionVi, useSavedWords } from "@/lib/guest-storage";
import { getStorageOwner } from "@/lib/account/storage";
import { useLanguage } from "@/components/language-provider";
import type { DictionaryEntry } from "@/lib/dictionary/mw";
import type { WordFamilyItem } from "@/lib/dictionary/word-family";
import type {
  DictionaryFound,
  DictionaryLookupResult,
  DictionaryNotFound,
  MeaningEnrichment,
  DerivedFormMatch,
} from "@/lib/dictionary/mw";
type ApiDictionaryFound = DictionaryFound & {
  wordFamily: WordFamilyItem[];
};

type ApiDictionaryLookupResult =
  | ApiDictionaryFound
  | DictionaryNotFound;
// Session-only cache of successful API lookups, keyed by lowercase word.
const entryCache = new Map<
  string,
  ApiDictionaryFound
>();
// Words whose AI enrichment (VI definition, synonyms) is already merged in,
// and words whose enrichment request is still running.
// Session-only cache of exact-source (Wiktionary) hydrations for saved Wiktionary meanings, keyed by lowercase word.
// Separate from `entryCache`: the two providers are never mixed.
const wiktEntryCache = new Map<string, DictionaryEntry[]>();
// Ordinary-search results that came from the Wiktionary gap lookup (MW had no usable meaning). Kept apart from
// `entryCache` so they can never enter MW-only enrichment or be mistaken for an MW entry.
const wiktGapCache = new Map<string, DictionaryEntry[]>();
type WiktState = { key: string; attempt: number; status: "ready" | "unavailable" };
const enrichedKeys = new Set<string>();
const enrichingKeys = new Set<string>();

/**
 * Give already-saved exact meanings their late Vietnamese definition. Ids use
 * the same word + part of speech + position rule as ApiEntry; storage only
 * patches an item that still exists with the same English definition.
 */
function enrichSavedMeanings(found: ApiDictionaryFound) {
  const counters = newIdCounters();
  for (const entry of found.entries) {
    const idBase = `${found.entries[0].word.toLowerCase().split(" ").join("-")}:${entry.partOfSpeech}`;
    for (const { meaning, id } of placeMeanings(entry, entry.partOfSpeech, idBase, counters)) {
      if (!meaning.definitionVi) continue;
      addSavedWordDefinitionVi(
        id,
        capitalizeFirst(meaning.definition),
        meaning.definitionVi,
      );
    }
  }
}

/**
 * Overlay enrichment onto MW entries. Applied per meaning only when the
 * definition text matches, so a stale or reordered response can never attach
 * to the wrong sense.
 */
function applyEnrichment(
  found: ApiDictionaryFound,
  enrichment: MeaningEnrichment[][],
): ApiDictionaryFound {
  return {
    ...found,
    entries: found.entries.map((entry, entryIndex) => ({
      ...entry,
      meanings: entry.meanings.map((meaning, meaningIndex) => {
        const extra = enrichment[entryIndex]?.[meaningIndex];
        if (!extra || extra.definition !== meaning.definition) return meaning;
        return {
          ...meaning,
          ...(extra.definitionVi ? { definitionVi: extra.definitionVi } : {}),
          ...(extra.synonyms ? { synonyms: extra.synonyms } : {}),
        };
      }),
    })),
  };
}

// Only async API outcomes live in React state. Idle, fixture, loading and
// cache hits are derived during render.
type LookupState =
  | { key: string; attempt: number; status: "ok" }
  | { key: string; attempt: number; status: "notFound"; suggestions: string[]; derived?: DerivedFormMatch }
  | { key: string; attempt: number; status: "error" };

export default function DictionaryPage() {
  return (
    <Suspense>
      <Dictionary />
    </Suspense>
  );
}

function Dictionary() {
  const { language, setLanguage } = useLanguage();
  const searchParams = useSearchParams();
  const word = searchParams.get("word")?.trim() ?? "";
  const meaningId = searchParams.get("meaning");
  const key = word.toLowerCase();
  // An exact saved Wiktionary meaning (`meaning=wikt:...`) is hydrated from Wiktionary alone: no Merriam-Webster lookup
  // starts, and it takes precedence over the preview fixture. Ordinary search never takes this path.
  const wiktExact = meaningId !== null && meaningId.startsWith("wikt:");
  const isFixture = !wiktExact && key === MOCK_WORD_ENTRY.word.toLowerCase();
  const [wiktState, setWiktState] = useState<WiktState | null>(null);
  const [lookup, setLookup] = useState<LookupState | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Bumped when enrichment lands in the module-level cache, to re-render.
  const [, setEnrichmentVersion] = useState(0);
  const { savedWords, saveWord } = useSavedWords();

  const savedIdsSet = useMemo(() => {
    return new Set(savedWords.map((w) => w.id));
  }, [savedWords]);

  const wiktEntries = wiktExact && key ? wiktEntryCache.get(key) : undefined;
  // The deterministic id must exist in the current provider entry before it is treated as the same exact sense.
  const wiktHasExact = wiktEntries?.some((entry) => entry.meanings.some((meaning) => meaning.id === meaningId)) ?? false;
  const savedExternal = wiktExact ? savedWords.find((w) => w.id === meaningId) : undefined;
  const currentWikt = wiktState?.key === key && wiktState.attempt === attempt ? wiktState : undefined;

  const wordData = MOCK_WORD_ENTRY;
  const wordTags = Array.from(
    new Set(wordData.meanings.flatMap((meaning) => meaning.tags ?? []))
  );
  const selectedMeaning =
    isFixture && meaningId !== null
      ? wordData.meanings.find((meaning) => meaning.id === meaningId)
      : undefined;
  const requestedMeaningUnavailable =
    isFixture && meaningId !== null && selectedMeaning === undefined;
  // Presentation only: collocations stay stored per meaning in the data model.
  const collocations = Array.from(
    new Set(wordData.meanings.flatMap((meaning) => meaning.collocations ?? []))
  );

  const cachedEntries = key && !isFixture && !wiktExact ? entryCache.get(key) : undefined;
  const gapEntries = key && !isFixture && !wiktExact ? wiktGapCache.get(key) : undefined;
  const currentLookup =
    lookup?.key === key && lookup.attempt === attempt ? lookup : undefined;
  const isLoading = key !== "" && !isFixture && !wiktExact && !cachedEntries && !gapEntries && !currentLookup;

  const apiMeaningSelected =
    !isFixture && meaningId !== null && cachedEntries !== undefined;

  const search = searchParams.toString();
  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        LAST_DICTIONARY_KEY,
        search ? `?${search}` : "",
      );
    } catch {
      // Storage unavailable: Dictionary simply opens at the root.
    }
  }, [search]);

  useEffect(() => {
    if (apiMeaningSelected) {
      document
        .getElementById(`meaning-${meaningId}`)
        ?.scrollIntoView({ block: "center" });
    }
  }, [apiMeaningSelected, meaningId]);

  useEffect(() => {
    if (selectedMeaning) {
      document
        .getElementById(`meaning-${selectedMeaning.id}`)
        ?.scrollIntoView({ block: "center" });
    }
  }, [selectedMeaning]);

  useEffect(() => {
    if (!key || isFixture || wiktExact || entryCache.has(key) || wiktGapCache.has(key)) return;

    const controller = new AbortController();
    fetch(`/api/dictionary/${encodeURIComponent(key)}`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error(`Lookup failed: ${response.status}`);
return response.json() as Promise<ApiDictionaryLookupResult>;
      })
      .then((result) => {
        if (controller.signal.aborted) return;
        if ("entries" in result && result.entries.length > 0) {
          if ((result as { meaningAvailability?: string }).meaningAvailability === "wiktionary-gap") wiktGapCache.set(key, result.entries);
          else entryCache.set(key, result);
          setLookup({ key, attempt, status: "ok" });
        } else if ("fallbackUnavailable" in result) {
          // MW had no usable meaning and the fallback provider failed: not proof that the word has no entry.
          setLookup({ key, attempt, status: "error" });
        } else {
          setLookup({
            key,
            attempt,
            status: "notFound",
            suggestions: "notFound" in result ? result.suggestions : [],
            ...("notFound" in result && result.derived ? { derived: result.derived } : {}),
          });
        }
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setLookup({ key, attempt, status: "error" });
      });

    return () => controller.abort();
  }, [key, isFixture, wiktExact, attempt]);

  // Exact saved Wiktionary meaning: ask the dedicated source-specific route, never the ordinary MW-first lookup.
  useEffect(() => {
    if (!key || !wiktExact || wiktEntryCache.has(key)) return;
    const controller = new AbortController();
    fetch(`/api/dictionary/${encodeURIComponent(key)}?source=wiktionary`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Lookup failed: ${response.status}`);
        return response.json() as Promise<{ entries?: DictionaryEntry[]; sourceUnavailable?: true; notFound?: true }>;
      })
      .then((result) => {
        if (controller.signal.aborted) return;
        if (result.sourceUnavailable) return setWiktState({ key, attempt, status: "unavailable" });
        // The provider answered: cache what it has (possibly nothing) so a missing exact id reads as stale, not as loading.
        wiktEntryCache.set(key, result.entries ?? []);
        setWiktState({ key, attempt, status: "ready" });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setWiktState({ key, attempt, status: "unavailable" });
      });
    return () => controller.abort();
  }, [key, wiktExact, attempt]);

  useEffect(() => {
    if (wiktHasExact) document.getElementById(`meaning-${meaningId}`)?.scrollIntoView({ block: "center" });
  }, [wiktHasExact, meaningId]);

  // Core entry renders first; Vietnamese definitions and synonyms follow.
  const hasEntry = cachedEntries !== undefined;
  useEffect(() => {
    if (
      !key ||
      isFixture ||
      !hasEntry ||
      enrichedKeys.has(key) ||
      enrichingKeys.has(key)
    ) {
      return;
    }

    // Not aborted on navigation: it writes to the module cache by key, and a
    // meaning saved before it returns should still receive its Vietnamese text.
    enrichingKeys.add(key);
    const enrichmentOwner = getStorageOwner();
    fetch(`/api/dictionary/${encodeURIComponent(key)}?enrich=1`)
      .then((response) => {
        if (!response.ok) throw new Error(`Enrichment failed: ${response.status}`);
        return response.json() as Promise<{ entries: MeaningEnrichment[][] }>;
      })
      .then(({ entries }) => {
        const current = entryCache.get(key);
        if (!current) return;
        const enriched = applyEnrichment(current, entries);
        entryCache.set(key, enriched);
        enrichedKeys.add(key);
        if (getStorageOwner() === enrichmentOwner) enrichSavedMeanings(enriched);
        setEnrichmentVersion((n) => n + 1);
      })
      .catch(() => {
        // Enrichment is optional; the Merriam-Webster entry stays as shown.
      })
      .finally(() => enrichingKeys.delete(key));
  }, [key, isFixture, hasEntry]);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Navbar language={language} onLanguageChange={setLanguage} />

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        {/* Search */}
        <section aria-label="Search dictionary">
          <SearchBar key={word} initialWord={word} />
        </section>

        {key === "" ? (
          <section aria-label="Start a dictionary lookup" className="mx-auto max-w-sm space-y-4 py-10 text-center sm:py-14">
            <Image src="/illustrations/word-meaning-empty.svg" width={160} height={112} alt="" aria-hidden="true" className="mx-auto" />
            <p className="text-support text-muted-foreground">
              Search for an English word to see its meanings.
            </p>
          </section>
        ) : wiktExact ? (
          wiktEntries ? (
            wiktHasExact ? (
              <ApiEntry
                entries={wiktEntries}
                collocations={[]}
                wordFamily={[]}
                savedIds={savedIdsSet}
                selectedMeaningId={meaningId}
                language={language}
                onAdd={saveWord}
              />
            ) : (
              <SavedSourceRecovery state="stale" word={word} item={savedExternal} language={language} />
            )
          ) : currentWikt?.status === "unavailable" ? (
            <SavedSourceRecovery state="unavailable" word={word} item={savedExternal} language={language} onRetry={() => setAttempt((count) => count + 1)} />
          ) : (
            <LookupSkeleton word={word} />
          )
        ) : isFixture ? (
          requestedMeaningUnavailable ? (
            <p className="text-sm text-muted-foreground" role="status">
              This saved meaning isn&apos;t available in the current dictionary
              preview.
            </p>
          ) : (
            <div className="space-y-6">
              <WordHeader
                word={wordData.word}
                ipa={wordData.ipa}
                partOfSpeech={wordData.partOfSpeech}
                tags={wordTags}
              />

              <section
                aria-label="Definitions and meanings"
                className="space-y-1"
              >
                <h2 className="sr-only">Meanings</h2>
                {wordData.meanings.map((meaning, index) => (
                  <MeaningItem
                    key={meaning.id}
                    meaning={meaning}
                    number={index + 1}
                    word={wordData.word}
                    partOfSpeech={wordData.partOfSpeech}
                    language={language}
                    isAdded={savedIdsSet.has(meaning.id)}
                    isSelected={selectedMeaning?.id === meaning.id}
                    onAdd={saveWord}
                  />
                ))}
              </section>

              {collocations.length > 0 && (
                <Collocations collocations={collocations} />
              )}

              <WordConnections
                connections={wordData.connections}
                language={language}
              />

              <Synonyms synonyms={wordData.synonyms} />
            </div>
          )
        ) : cachedEntries ? (
          <ApiEntry
            entries={cachedEntries.entries}
            collocations={cachedEntries.collocations}
            wordFamily={cachedEntries.wordFamily}
            savedIds={savedIdsSet}
            selectedMeaningId={meaningId}
            language={language}
            onAdd={saveWord}
          />
        ) : gapEntries ? (
          <ApiEntry
            entries={gapEntries}
            collocations={[]}
            wordFamily={[]}
            savedIds={savedIdsSet}
            selectedMeaningId={meaningId}
            language={language}
            onAdd={saveWord}
          />
        ) : isLoading ? (
          <LookupSkeleton word={word} />
        ) : currentLookup?.status === "error" ? (
          <p className="text-sm text-muted-foreground" role="status">
            Couldn&apos;t load this word right now.{" "}
            <button
              type="button"
              onClick={() => setAttempt((count) => count + 1)}
              className="underline underline-offset-2 hover:text-foreground"
            >
              Try again
            </button>
          </p>
        ) : currentLookup?.status === "notFound" ? (
          <div className="space-y-2" role="status">
            <p className="text-sm text-muted-foreground">
              No dictionary entry found for &lsquo;{word}&rsquo;.
            </p>
            {currentLookup.derived && (
              <p className="text-sm text-muted-foreground">
                The dictionary lists it as a form of{" "}
                <Link
                  href={`/dictionary?word=${encodeURIComponent(currentLookup.derived.parent.word)}`}
                  className="text-primary underline underline-offset-2"
                >
                  {currentLookup.derived.parent.word}
                </Link>
                , with no separate meaning.
              </p>
            )}
            {currentLookup.suggestions.length > 0 && (
              <p className="text-sm text-muted-foreground">
                Did you mean:{" "}
                {currentLookup.suggestions.map((suggestion, index) => (
                  <span key={suggestion}>
                    {index > 0 && ", "}
                    <Link
                      href={`/dictionary?word=${encodeURIComponent(suggestion)}`}
                      className="text-primary underline underline-offset-2"
                    >
                      {suggestion}
                    </Link>
                  </span>
                ))}
              </p>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}

/** Layout-stable placeholder shaped like a Dictionary entry; no fake content. */
function LookupSkeleton({ word }: { word: string }) {
  const bar = "rounded bg-border/60";
  return (
    <div role="status" aria-label={`Looking up ${word}`} className="space-y-6">
      <div className="space-y-2 border-b border-border pb-4">
        <div className={`h-8 w-40 ${bar}`} />
        <div className={`h-4 w-24 ${bar}`} />
      </div>
      <div className="space-y-1">
        <div className={`h-4 w-12 ${bar}`} />
        <div className="space-y-3 py-3">
          <div className={`h-5 w-full ${bar}`} />
          <div className={`h-5 w-5/6 ${bar}`} />
          <div className={`h-5 w-2/3 ${bar}`} />
        </div>
      </div>
    </div>
  );
}
