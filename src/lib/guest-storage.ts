"use client";

import { useSyncExternalStore, useMemo } from "react";
import { getStorageOwner, readLearningStorage, writeLearningStorage } from "@/lib/account/storage";
import type { SavedWordItem } from "@/types/dictionary";

export const SAVED_WORDS_STORAGE_KEY = "wordly_saved_words";

// Future sign-in threshold milestones (approximately 5 and 10 saved meanings)
export const GUEST_SIGNIN_THRESHOLDS = [5, 10] as const;

// --- SAVED WORDS STORE ---

let cachedOwner: string | null = null;
let cachedSavedWordsRaw: string | null = null;
let cachedSavedWords: SavedWordItem[] = [];
let readError: string | null = null;
let writeError: string | null = null;

function isSavedWord(value: unknown): value is SavedWordItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  if (!["id", "word", "partOfSpeech", "definition", "dateAdded"].every(
    (key) => typeof item[key] === "string"
  )) return false;
  if (!["definitionVi", "example", "exampleVi", "sourceWord"].every(
    (key) => item[key] === undefined || typeof item[key] === "string"
  )) return false;
  if (item.source !== undefined) {
    if (!item.source || typeof item.source !== "object") return false;
    const source = item.source as Record<string, unknown>;
    if (source.provider !== "wiktionary" || !["entry", "url", "license", "licenseUrl"].every(
      (key) => typeof source[key] === "string"
    )) return false;
  }
  return true;
}

function subscribeSavedWords(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener("wordly_saved_words_changed", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("wordly_saved_words_changed", callback);
  };
}

// Mutations must use this strict read, never a stale render snapshot. If a read
// fails, preserve the stored bytes rather than replacing them with an empty list.
function readSavedWords(): SavedWordItem[] {
  const owner = getStorageOwner();
  if (owner !== cachedOwner) {
    cachedOwner = owner; cachedSavedWordsRaw = null; cachedSavedWords = []; readError = null; writeError = null;
  }
  let raw: string | null;
  try {
    raw = readLearningStorage(SAVED_WORDS_STORAGE_KEY);
  } catch {
    readError = "Your saved meanings cannot be accessed. Allow site storage in your browser, then try your action again.";
    throw new Error("Saved meanings are inaccessible");
  }
  if (raw !== cachedSavedWordsRaw) {
    try {
      const parsed: unknown = raw === null ? [] : JSON.parse(raw);
      if (!Array.isArray(parsed) || !parsed.every(isSavedWord)) throw new Error("Invalid saved meanings");
      cachedSavedWords = parsed;
      cachedSavedWordsRaw = raw;
    } catch {
      readError = "Your saved meanings could not be read. They have been left untouched. Please do not clear your browser data; try again in the browser where you saved them.";
      throw new Error("Saved meanings are invalid");
    }
  }
  readError = null;
  return cachedSavedWords;
}

function getSavedWordsSnapshot(): SavedWordItem[] {
  if (typeof window === "undefined") return emptySavedWordsServer;
  try {
    return readSavedWords();
  } catch {
    return cachedSavedWords;
  }
}

function getStorageErrorSnapshot(): string | null {
  getSavedWordsSnapshot();
  return readError ?? writeError;
}

export function useSavedWordsError() {
  return useSyncExternalStore(subscribeSavedWords, getStorageErrorSnapshot, () => null);
}

function changeSavedWords(update: (current: SavedWordItem[]) => SavedWordItem[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    const current = readSavedWords();
    const updated = update(current);
    if (updated !== current) {
      const raw = JSON.stringify(updated);
      writeLearningStorage(SAVED_WORDS_STORAGE_KEY, raw);
      // Publish only after persistence succeeds.
      cachedSavedWordsRaw = raw;
      cachedSavedWords = updated;
    }
    writeError = null;
    window.dispatchEvent(new Event("wordly_saved_words_changed"));
    return true;
  } catch {
    writeError = "Your last change could not be saved. Browser storage may be full or blocked. Check your browser storage settings, then try your action again.";
    window.dispatchEvent(new Event("wordly_saved_words_changed"));
    return false;
  }
}

const emptySavedWordsServer: SavedWordItem[] = [];
function getSavedWordsServerSnapshot(): SavedWordItem[] {
  return emptySavedWordsServer;
}

export function saveWord(item: SavedWordItem): boolean {
  return changeSavedWords((current) => current.some((w) => w.id === item.id) ? current : [item, ...current]);
}

export function removeWord(id: string): void {
  changeSavedWords((current) => current.some((w) => w.id === id) ? current.filter((w) => w.id !== id) : current);
}

export type SavedWordLearningPatch = Pick<
  SavedWordItem,
  "hasPracticed" | "needsAnotherLook" | "reviewDueAt" | "lastReviewedAt" | "reviewStep"
>;

// Patches only the learning fields of one exact saved meaning. A missing id or
// an unchanged value writes nothing, so legacy data is never rewritten needlessly.
export function updateSavedWordLearning(
  id: string,
  patch: SavedWordLearningPatch
): boolean {
  return changeSavedWords((current) => {
    const target = current.find((w) => w.id === id);
    if (!target) return current;

    const changed = (
      Object.keys(patch) as (keyof SavedWordLearningPatch)[]
    ).some((key) => key === "hasPracticed" || key === "needsAnotherLook"
      ? (target[key] === true) !== (patch[key] === true)
      : target[key] !== patch[key]);
    if (!changed) return current;

    return current.map((w) => (w.id === id ? { ...w, ...patch } : w));
  });
}

// Adds a late Vietnamese definition to one exact saved meaning. It only patches
// an item that still exists, still has the same English definition, and has no
// Vietnamese definition yet; it never creates an item.
export function addSavedWordDefinitionVi(
  id: string,
  definition: string,
  definitionVi: string
): void {
  changeSavedWords((current) => {
    const target = current.find((w) => w.id === id);
    if (!target || target.definition !== definition || target.definitionVi) {
      return current;
    }

    return current.map((w) =>
      w.id === id ? { ...w, definitionVi } : w
    );
  });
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
