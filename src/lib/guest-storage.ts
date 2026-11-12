"use client";

import { useSyncExternalStore, useMemo } from "react";
import type { SavedWordItem } from "@/types/dictionary";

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
      cachedSavedWords = parsed;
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
    const updated = [item, ...current];
    cachedSavedWordsRaw = JSON.stringify(updated);
    cachedSavedWords = updated;
    localStorage.setItem(SAVED_WORDS_STORAGE_KEY, cachedSavedWordsRaw);
    window.dispatchEvent(new Event("wordly_saved_words_changed"));
  } catch {
    // Storage error / full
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

export type SavedWordLearningPatch = Pick<
  SavedWordItem,
  "hasPracticed" | "needsAnotherLook"
>;

// Patches only the learning fields of one exact saved meaning. A missing id or
// an unchanged value writes nothing, so legacy data is never rewritten needlessly.
export function updateSavedWordLearning(
  id: string,
  patch: SavedWordLearningPatch
): void {
  if (typeof window === "undefined") return;
  try {
    const current = getSavedWordsSnapshot();
    const target = current.find((w) => w.id === id);
    if (!target) return;

    const changed = (
      Object.keys(patch) as (keyof SavedWordLearningPatch)[]
    ).some((key) => (target[key] === true) !== (patch[key] === true));
    if (!changed) return;

    const updated = current.map((w) => (w.id === id ? { ...w, ...patch } : w));
    cachedSavedWordsRaw = JSON.stringify(updated);
    cachedSavedWords = updated;
    localStorage.setItem(SAVED_WORDS_STORAGE_KEY, cachedSavedWordsRaw);
    window.dispatchEvent(new Event("wordly_saved_words_changed"));
  } catch {
    // Storage error
  }
}

// Adds a late Vietnamese definition to one exact saved meaning. It only patches
// an item that still exists, still has the same English definition, and has no
// Vietnamese definition yet; it never creates an item.
export function addSavedWordDefinitionVi(
  id: string,
  definition: string,
  definitionVi: string
): void {
  if (typeof window === "undefined") return;
  try {
    const current = getSavedWordsSnapshot();
    const target = current.find((w) => w.id === id);
    if (!target || target.definition !== definition || target.definitionVi) {
      return;
    }

    const updated = current.map((w) =>
      w.id === id ? { ...w, definitionVi } : w
    );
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
    removeWord,
    isSaved,
    count: savedWords.length,
  };
}
