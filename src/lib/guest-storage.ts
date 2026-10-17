"use client";

import { useSyncExternalStore, useMemo } from "react";
import { SavedWordItem, LearningStatus } from "@/types/dictionary";

export const SAVED_WORDS_STORAGE_KEY = "wordly_saved_words";

// Future sign-in threshold milestones (approximately 5 and 10 saved meanings)
export const GUEST_SIGNIN_THRESHOLDS = [5, 10] as const;

// --- SAVED WORDS STORE ---

let cachedSavedWordsRaw: string | null = null;
let cachedSavedWords: SavedWordItem[] = [];

function subscribeSavedWords(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener("wordly_saved_words_changed", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("wordly_saved_words_changed", callback);
  };
}

function getSavedWordsSnapshot(): SavedWordItem[] {
  if (typeof window === "undefined") return cachedSavedWords;
  try {
    const raw = localStorage.getItem(SAVED_WORDS_STORAGE_KEY);
    if (raw === cachedSavedWordsRaw) {
      return cachedSavedWords;
    }
    cachedSavedWordsRaw = raw;
    if (!raw) {
      cachedSavedWords = [];
      return cachedSavedWords;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      // Ensure each item has status defaulting to "NEW"
      cachedSavedWords = parsed.map((item) => ({
        ...item,
        status: item.status || "NEW",
      }));
    } else {
      cachedSavedWords = [];
    }
    return cachedSavedWords;
  } catch {
    return cachedSavedWords;
  }
}

const emptySavedWordsServer: SavedWordItem[] = [];
function getSavedWordsServerSnapshot(): SavedWordItem[] {
  return emptySavedWordsServer;
}

export function saveWord(item: SavedWordItem): void {
  if (typeof window === "undefined") return;
  try {
    const current = getSavedWordsSnapshot();
    if (current.some((w) => w.id === item.id)) {
      return; // Already saved
    }
    const itemWithStatus: SavedWordItem = {
      ...item,
      status: item.status || "NEW",
    };
    const updated = [itemWithStatus, ...current];
    cachedSavedWordsRaw = JSON.stringify(updated);
    cachedSavedWords = updated;
    localStorage.setItem(SAVED_WORDS_STORAGE_KEY, cachedSavedWordsRaw);
    window.dispatchEvent(new Event("wordly_saved_words_changed"));
  } catch {
    // Storage error / full
  }
}

export function updateWordStatus(id: string, newStatus: LearningStatus): void {
  if (typeof window === "undefined") return;
  try {
    const current = getSavedWordsSnapshot();
    const updated = current.map((w) =>
      w.id === id ? { ...w, status: newStatus } : w
    );
    cachedSavedWordsRaw = JSON.stringify(updated);
    cachedSavedWords = updated;
    localStorage.setItem(SAVED_WORDS_STORAGE_KEY, cachedSavedWordsRaw);
    window.dispatchEvent(new Event("wordly_saved_words_changed"));
  } catch {
    // Storage error
  }
}

export function removeWord(id: string): void {
  if (typeof window === "undefined") return;
  try {
    const current = getSavedWordsSnapshot();
    const updated = current.filter((w) => w.id !== id);
    cachedSavedWordsRaw = JSON.stringify(updated);
    cachedSavedWords = updated;
    localStorage.setItem(SAVED_WORDS_STORAGE_KEY, cachedSavedWordsRaw);
    window.dispatchEvent(new Event("wordly_saved_words_changed"));
  } catch {
    // Storage error
  }
}

export function useSavedWords() {
  const savedWords = useSyncExternalStore(
    subscribeSavedWords,
    getSavedWordsSnapshot,
    getSavedWordsServerSnapshot
  );

  const savedIdsSet = useMemo(() => {
    return new Set(savedWords.map((w) => w.id));
  }, [savedWords]);

  const isSaved = (id: string) => savedIdsSet.has(id);

  return {
    savedWords,
    saveWord,
    updateWordStatus,
    removeWord,
    isSaved,
    count: savedWords.length,
  };
}
