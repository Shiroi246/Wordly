"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { Navbar } from "@/components/navbar";
import { SearchBar } from "@/components/dictionary/search-bar";
import { WordHeader } from "@/components/dictionary/word-header";
import { MeaningItem } from "@/components/dictionary/meaning-item";
import { Collocations } from "@/components/dictionary/collocations";
import { WordConnections } from "@/components/dictionary/word-connections";
import { Synonyms } from "@/components/dictionary/synonyms";
import { MOCK_WORD_ENTRY } from "@/data/mock-word";
import { useSavedWords } from "@/lib/guest-storage";
import { useLanguage } from "@/components/language-provider";

interface RequestedMeaning {
  word: string;
  meaningId: string;
}

function subscribeToLocationChanges(callback: () => void) {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

function getLocationSearch() {
  return window.location.search;
}

function getServerLocationSearch() {
  return "";
}

export default function Home() {
  const { language, setLanguage } = useLanguage();
  const search = useSyncExternalStore(
    subscribeToLocationChanges,
    getLocationSearch,
    getServerLocationSearch
  );
  const params = new URLSearchParams(search);
  const word = params.get("word");
  const meaningId = params.get("meaning");
  const requestedMeaning: RequestedMeaning | null =
    word !== null || meaningId !== null
      ? { word: word ?? "", meaningId: meaningId ?? "" }
      : null;
  const { savedWords, saveWord } = useSavedWords();

  const savedIdsSet = useMemo(() => {
    return new Set(savedWords.map((w) => w.id));
  }, [savedWords]);

  const wordData = MOCK_WORD_ENTRY;
  const wordTags = Array.from(
    new Set(wordData.meanings.flatMap((meaning) => meaning.tags ?? []))
  );
  const selectedMeaning =
    requestedMeaning?.word.toLowerCase() === wordData.word.toLowerCase()
      ? wordData.meanings.find(
          (meaning) => meaning.id === requestedMeaning.meaningId
        )
      : undefined;
  const requestedMeaningUnavailable =
    requestedMeaning !== null && selectedMeaning === undefined;
  // Presentation only: collocations stay stored per meaning in the data model.
  const collocations = Array.from(
    new Set(wordData.meanings.flatMap((meaning) => meaning.collocations ?? []))
  );

  useEffect(() => {
    if (selectedMeaning) {
      document
        .getElementById(`meaning-${selectedMeaning.id}`)
        ?.scrollIntoView({ block: "center" });
    }
  }, [selectedMeaning]);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Navbar language={language} onLanguageChange={setLanguage} />

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        {/* Search */}
        <section aria-label="Search dictionary">
          <SearchBar />
        </section>

        {requestedMeaningUnavailable ? (
          <p className="text-sm text-muted-foreground" role="status">
            This saved meaning isn&apos;t available in the current dictionary
            preview. Only &apos;{wordData.word}&apos; is loaded right now.
          </p>
        ) : (
          <div className="space-y-6">
            <WordHeader
              word={wordData.word}
              ipa={wordData.ipa}
              partOfSpeech={wordData.partOfSpeech}
              tags={wordTags}
            />

            <section aria-label="Definitions and meanings" className="space-y-1">
              <h2 className="sr-only">Meanings</h2>
              {wordData.meanings.map((meaning) => (
                <MeaningItem
                  key={meaning.id}
                  meaning={meaning}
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
              <Collocations
                headword={wordData.word}
                collocations={collocations}
              />
            )}

            <WordConnections
              connections={wordData.connections}
              language={language}
            />

            <Synonyms synonyms={wordData.synonyms} />
          </div>
        )}
      </main>
    </div>
  );
}
