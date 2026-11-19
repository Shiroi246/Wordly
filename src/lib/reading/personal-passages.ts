import type { ReadingPassage } from "@/data/reading-passages";
import { isPassageSenses, type PassageSenses } from "./passage-senses";

export const PERSONAL_PASSAGES_KEY = "wordly_personal_passages";
export const MAX_PASSAGE_LENGTH = 30_000;
export const MAX_PERSONAL_PASSAGES = 20;
export interface PersonalPassage { id: string; title: string; text: string; createdAt: string; suggestMeanings?: boolean; contextSuggestions?: PassageSenses }

export function validatePassage(title: string, text: string): string | null {
  if (!title.trim() || title.trim().length > 120) return "Use a title between 1 and 120 characters.";
  if (text.trim().length < 20) return "Paste at least 20 characters of reading text.";
  if (text.length > MAX_PASSAGE_LENGTH) return "Use a passage of up to 30,000 characters.";
  return null;
}

export function parsePersonalPassages(raw: string | null): PersonalPassage[] {
  if (!raw) return [];
  const items: unknown = JSON.parse(raw);
  if (!Array.isArray(items) || items.length > MAX_PERSONAL_PASSAGES || items.some(item =>
    !item || typeof item.id !== "string" || !item.id.trim() || typeof item.title !== "string" ||
    typeof item.text !== "string" || typeof item.createdAt !== "string" || validatePassage(item.title, item.text) ||
    (item.suggestMeanings !== undefined && typeof item.suggestMeanings !== "boolean") ||
    (item.contextSuggestions !== undefined && !isPassageSenses(item.contextSuggestions))
  )) throw new Error("Your saved readings could not be read. They have been left untouched.");
  if (new Set(items.map(item => item.id)).size !== items.length) throw new Error("Duplicate reading identifiers; saved data left untouched.");
  return items;
}

export function asReadingPassage(item: PersonalPassage): ReadingPassage {
  return { slug: item.id, title: item.title, type: "Your reading", topic: "Personal passage", estimatedMinutes: 0,
    paragraphs: item.text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean), personal: true, suggestMeanings: item.suggestMeanings, contextSuggestions: item.contextSuggestions };
}
