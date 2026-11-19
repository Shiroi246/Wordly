import { sentenceWords, splitSentences, type ReadingSense } from "./context-sense";
import { senseFingerprint, type ContextTarget } from "./context-support";

export interface PassageSense {
  anchor?: string;
  sentence: string;
  wordIndex: number;
  surface: string;
  senseId: string;
  definition: string;
  inventory: string;
}
export interface PassageSenseCheck { sentence: string; wordIndex: number; inventory: string; anchor?: string }
export interface PassageSenses { passage: string; model: string; selections: PassageSense[]; checked?: PassageSenseCheck[] }

/** Account/import payloads are untrusted. Invalid cache metadata never becomes a suggestion. */
export function isPassageSenses(value: unknown): value is PassageSenses {
  if (!value || typeof value !== "object") return false;
  const v = value as PassageSenses;
  const check = (s: PassageSenseCheck) => s && typeof s.sentence === "string" && s.sentence.length <= 2500 && Number.isInteger(s.wordIndex) && s.wordIndex >= 0 && typeof s.inventory === "string" && s.inventory.length <= 100 && (s.anchor === undefined || (typeof s.anchor === "string" && /^reading-word-\d+-\d+-\d+$/.test(s.anchor)));
  return typeof v.passage === "string" && v.passage.length <= 100 && typeof v.model === "string" && v.model.length <= 100 &&
    Array.isArray(v.selections) && v.selections.length <= 1000 && v.selections.every(s => check(s) && typeof s.surface === "string" && s.surface.length <= 80 && typeof s.senseId === "string" && s.senseId.length <= 300 && typeof s.definition === "string" && s.definition.length <= 5000) &&
    (v.checked === undefined || (Array.isArray(v.checked) && v.checked.length <= 1000 && v.checked.every(check)));
}

export const passageFingerprint = (paragraphs: readonly string[]) => senseFingerprint(JSON.stringify(paragraphs));
export const inventoryFingerprint = (senses: readonly ReadingSense[]) => senseFingerprint(JSON.stringify(senses.map(s => ({ id: s.id, definition: s.definition, grammar: s.grammar, phrase: s.phrase, examples: s.examples })).sort((a, b) => a.id.localeCompare(b.id))));

/** Repeated sentences can have different meanings in different paragraphs. */
export function passageEncounter(paragraphs: readonly string[], target: { sentence: string; wordIndex: number; anchorId?: string }) {
  const matches: { paragraph: string; anchor: string; offset: number }[] = [];
  paragraphs.forEach((paragraph, p) => {
    let cursor = 0;
    splitSentences(paragraph).forEach((sentence, s) => {
      const start = paragraph.indexOf(sentence, cursor);
      cursor = start + sentence.length;
      if (start >= 0 && sentence.trim() === target.sentence.trim()) matches.push({ paragraph, anchor: `reading-word-${p}-${s}-${target.wordIndex}`, offset: start + sentence.length - sentence.trimStart().length });
    });
  });
  return target.anchorId ? matches.find(m => m.anchor === target.anchorId) ?? null : matches.length === 1 ? matches[0] : null;
}

/** Published, AI-reviewed suggestions are not authored validations. No learner-time AI requests. */
export function validatedPassageSense(cache: PassageSenses | undefined, paragraphs: readonly string[], target: (ContextTarget & { anchorId?: string }) | null, senses: readonly ReadingSense[]) {
  if (!cache || !target || cache.passage !== passageFingerprint(paragraphs)) return null;
  if (target.span[0] !== target.span[1] || target.canonical || target.source || target.phraseId) return null;
  // Reading trims the sentence's surrounding whitespace before sending a lookup.
  const encounter = passageEncounter(paragraphs, target);
  if (!encounter) return null;
  const selection = cache.selections.find(s => s.sentence.trim() === target.sentence.trim() && s.wordIndex === target.wordIndex && (s.anchor ? s.anchor === encounter.anchor : Boolean(passageEncounter(paragraphs, { sentence: target.sentence, wordIndex: target.wordIndex }))));
  if (!selection || selection.surface.toLowerCase() !== sentenceWords(target.sentence)[target.wordIndex]?.toLowerCase() || selection.inventory !== inventoryFingerprint(senses)) return null;
  const sense = senses.find(s => s.id === selection.senseId && s.definition === selection.definition && !s.phrase && !s.source);
  return sense ? { sense, others: senses.filter(s => s.id !== sense.id) } : null;
}
