import { emptyData, mergeGuest, parseLearningData, parseLocalAccount, type LocalAccount } from "./data";

export const WORDS_KEY = "wordly_saved_words";
export const READINGS_KEY = "wordly_personal_passages";
let owner: string | null = null;
let ownerEpoch = 0;
export const getStorageEpoch = () => ownerEpoch;
export const accountKey = (id: string) => `wordly_account:${id}`;
export const getStorageOwner = () => owner;
export function notifyLearningStorage() {
  window.dispatchEvent(new Event("wordly_saved_words_changed"));
  window.dispatchEvent(new Event("wordly_personal_readings_changed"));
  window.dispatchEvent(new Event("wordly_account_changed"));
}
export function setStorageOwner(id: string | null) { if (owner !== id) ownerEpoch++; owner = id; notifyLearningStorage(); }
export function readAccount(id: string): LocalAccount { return parseLocalAccount(localStorage.getItem(accountKey(id))); }
export function writeAccount(id: string, value: LocalAccount) {
  parseLearningData(value.data);
  localStorage.setItem(accountKey(id), JSON.stringify(value));
  if (owner === id) notifyLearningStorage();
}
export function readLearningStorage(key: string): string | null {
  if (!owner) return localStorage.getItem(key);
  const data = readAccount(owner).data;
  return JSON.stringify(key === WORDS_KEY ? data.words : data.passages);
}
export function writeLearningStorage(key: string, raw: string) {
  if (!owner) { localStorage.setItem(key, raw); return; }
  const current = readAccount(owner);
  const data = parseLearningData({ ...current.data, [key === WORDS_KEY ? "words" : "passages"]: JSON.parse(raw) });
  writeAccount(owner, { ...current, data, dirty: true });
}
export function importGuestData(id: string) {
  if (owner !== id) throw new Error("Account changed. Try again.");
  const guest = parseLearningData({ ...emptyData(), words: JSON.parse(localStorage.getItem(WORDS_KEY) ?? "[]"), passages: JSON.parse(localStorage.getItem(READINGS_KEY) ?? "[]") });
  const current = readAccount(id);
  writeAccount(id, { ...current, data: mergeGuest(current.data, guest), dirty: true });
}
