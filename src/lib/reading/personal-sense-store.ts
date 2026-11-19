import { getStorageEpoch, readLearningStorage, writeLearningStorage } from "@/lib/account/storage";
import { asReadingPassage, parsePersonalPassages, PERSONAL_PASSAGES_KEY } from "./personal-passages";
import { isPassageSenses, passageFingerprint, type PassageSense, type PassageSenses } from "./passage-senses";

/** Merge into the latest account-scoped snapshot, never a request's stale copy. */
export function storePersonalSense(id: string, stamp: string, epoch: number, record: { model: string; inventory: string; selection: PassageSense | null }, sentence: string, wordIndex: number, anchor?: string) {
  if (getStorageEpoch() !== epoch) return false;
  const items = parsePersonalPassages(readLearningStorage(PERSONAL_PASSAGES_KEY));
  const item = items.find(p => p.id === id);
  if (!item || !item.suggestMeanings || passageFingerprint(asReadingPassage(item).paragraphs) !== stamp) return false;
  const previous = item.contextSuggestions?.passage === stamp ? item.contextSuggestions : undefined;
  const different = (s: { sentence: string; wordIndex: number; anchor?: string }) => s.sentence.trim() !== sentence.trim() || s.wordIndex !== wordIndex || s.anchor !== anchor;
  const cache: PassageSenses = { passage: stamp, model: record.model,
    selections: [...(previous?.selections ?? []).filter(different), ...(record.selection ? [{ ...record.selection, ...(anchor ? { anchor } : {}) }] : [])],
    checked: [...(previous?.checked ?? []).filter(different), { sentence, wordIndex, inventory: record.inventory, ...(anchor ? { anchor } : {}) }] };
  if (!isPassageSenses(cache)) throw new Error("This reading's meaning cache is full or invalid.");
  writeLearningStorage(PERSONAL_PASSAGES_KEY, JSON.stringify(items.map(p => p.id === id ? { ...p, contextSuggestions: cache } : p)));
  window.dispatchEvent(new Event("wordly_personal_readings_changed")); return true;
}
