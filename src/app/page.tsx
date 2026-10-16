"use client";

import { useState, useSyncExternalStore } from "react";
import { Navbar } from "@/components/navbar";
import { SearchBar } from "@/components/dictionary/search-bar";
import { WordHeader } from "@/components/dictionary/word-header";
import { MeaningItem } from "@/components/dictionary/meaning-item";
import { WordConnections } from "@/components/dictionary/word-connections";
import { Synonyms } from "@/components/dictionary/synonyms";
import { MOCK_WORD_ENTRY } from "@/data/mock-word";
import { LanguageMode, PronunciationAccent } from "@/types/dictionary";

const LANGUAGE_STORAGE_KEY = "wordly_language";
const ACCENT_STORAGE_KEY = "wordly_accent";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("wordly-storage", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("wordly-storage", callback);
  };
}

function getLanguageSnapshot(): LanguageMode {
  if (typeof window === "undefined") return "EN";
  try {
    const val = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return val === "VI" ? "VI" : "EN";
  } catch {
    return "EN";
  }
}

function getLanguageServerSnapshot(): LanguageMode {
  return "EN";
}

function getAccentSnapshot(): PronunciationAccent {
  if (typeof window === "undefined") return "US";
  try {
    const val = localStorage.getItem(ACCENT_STORAGE_KEY);
    return val === "UK" ? "UK" : "US";
  } catch {
    return "US";
  }
}

function getAccentServerSnapshot(): PronunciationAccent {
  return "US";
}

export default function Home() {
  const language = useSyncExternalStore(
    subscribe,
    getLanguageSnapshot,
    getLanguageServerSnapshot
  );

  const accent = useSyncExternalStore(
    subscribe,
    getAccentSnapshot,
    getAccentServerSnapshot
  );

  const [savedItems, setSavedItems] = useState<Set<string>>(new Set());

  const handleLanguageChange = (newLang: LanguageMode) => {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, newLang);
      window.dispatchEvent(new Event("wordly-storage"));
    } catch {
      // Storage unavailable or blocked
    }
  };

  const handleAccentChange = (newAccent: PronunciationAccent) => {
    try {
      localStorage.setItem(ACCENT_STORAGE_KEY, newAccent);
      window.dispatchEvent(new Event("wordly-storage"));
    } catch {
      // Storage unavailable or blocked
    }
  };

  const handleToggleAdd = (id: string) => {
    setSavedItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const wordData = MOCK_WORD_ENTRY;

  return (
    <div className="min-h-screen bg-white text-foreground flex flex-col">
      <Navbar language={language} onLanguageChange={handleLanguageChange} />

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        {/* Search */}
        <section aria-label="Search dictionary">
          <SearchBar />
        </section>

        {/* Dictionary Entry */}
        <div className="space-y-6">
          {/* Word Header with Pronunciation Support */}
          <WordHeader
            word={wordData.word}
            ipa={wordData.ipa}
            partOfSpeech={wordData.partOfSpeech}
            accent={accent}
            onAccentChange={handleAccentChange}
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
                isAdded={savedItems.has(meaning.id)}
                onToggleAdd={handleToggleAdd}
              />
            ))}
          </section>

          {/* Word Connections */}
          <WordConnections
            connections={wordData.connections}
            language={language}
            savedItemIds={savedItems}
            onToggleAdd={handleToggleAdd}
          />

          {/* Synonyms */}
          <Synonyms synonyms={wordData.synonyms} />
        </div>
      </main>
    </div>
  );
}
