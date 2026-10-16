"use client";

import { useState, useMemo } from "react";
import { Navbar } from "@/components/navbar";
import { SearchBar } from "@/components/dictionary/search-bar";
import { WordHeader } from "@/components/dictionary/word-header";
import { MeaningItem } from "@/components/dictionary/meaning-item";
import { WordConnections } from "@/components/dictionary/word-connections";
import { Synonyms } from "@/components/dictionary/synonyms";
import { MOCK_WORD_ENTRY } from "@/data/mock-word";
import { useSavedWords } from "@/lib/guest-storage";
import { LanguageMode } from "@/types/dictionary";

export default function Home() {
  // In-memory language selection: defaults to "EN" on every fresh page load/reload
  const [language, setLanguage] = useState<LanguageMode>("EN");
  const { savedWords, saveWord } = useSavedWords();

  const savedIdsSet = useMemo(() => {
    return new Set(savedWords.map((w) => w.id));
  }, [savedWords]);

  const wordData = MOCK_WORD_ENTRY;

  return (
    <div className="min-h-screen bg-white text-foreground flex flex-col">
      <Navbar language={language} onLanguageChange={setLanguage} />

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        {/* Search */}
        <section aria-label="Search dictionary">
          <SearchBar />
        </section>

        {/* Dictionary Entry */}
        <div className="space-y-6">
          {/* Word Header */}
          <WordHeader
            word={wordData.word}
            ipa={wordData.ipa}
            partOfSpeech={wordData.partOfSpeech}
          />

          {/* Meanings */}
          <section aria-label="Definitions and meanings" className="space-y-1">
            <h2 className="sr-only">Meanings</h2>
            {wordData.meanings.map((meaning, index) => (
              <MeaningItem
                key={meaning.id}
                meaning={meaning}
                index={index + 1}
                word={wordData.word}
                partOfSpeech={wordData.partOfSpeech}
                language={language}
                isAdded={savedIdsSet.has(meaning.id)}
                onAdd={saveWord}
              />
            ))}
          </section>

          {/* Word Connections */}
          <WordConnections
            connections={wordData.connections}
            sourceWord={wordData.word}
            language={language}
            savedItemIds={savedIdsSet}
            onAdd={saveWord}
          />

          {/* Synonyms */}
          <Synonyms synonyms={wordData.synonyms} />
        </div>
      </main>
    </div>
  );
}
