import type { ReadingSense } from "./context-sense";

/**
 * Selective authored Context Support: an editor has validated ONE real exact dictionary sense for ONE encounter
 * in a Wordly-authored passage. It is a pointer, not data:
 *
 * - the encounter uses the Reading's own sentence + word position (`WordSelection.sentence` / `wordIndex`);
 * - `senseId` is an existing exact sense id (`mw:{lemma}:{pos}:{n}`); the canonical form and the source come from it;
 * - `senseCheck` fingerprints the English source definition the editor validated. Sense ids are positional, so
 *   an id alone cannot be trusted forever: a missing sense or a changed definition makes the mapping stale and
 *   it is ignored, which leaves today's resolver / chooser flow untouched;
 * - nothing here holds a definition, a gloss, a canonical form or Vietnamese. Short learner glosses are keyed by
 *   the exact sense id elsewhere (`PRACTICE_GLOSSES`), and Vietnamese stays attached to the sense itself.
 *
 * `surface` is only a human-readable anchor, checked by the content test against the word at `wordIndex`.
 */
export interface ContextSupport {
  sentence: string;
  wordIndex: number;
  surface: string;
  senseId: string;
  senseCheck: string;
}

/** Deterministic fingerprint (FNV-1a, 32 bit) of a source definition, ignoring case and spacing. */
export function senseFingerprint(definition: string): string {
  const text = definition.toLowerCase().replace(/\s+/g, " ").trim();
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export interface ContextTarget {
  sentence: string;
  wordIndex: number;
  span: readonly [number, number];
  /** Set when the target is a promoted / chosen larger unit or comes from the fallback source. */
  canonical?: string;
  source?: string;
  phraseId?: string;
}

/**
 * The validated exact sense for this encounter, or null. Null in every case that is not a clean, current match,
 * so the caller falls back to the normal resolver flow:
 *  - the target is not the plain clicked word (a larger unit never takes Context Support);
 *  - there is no mapping for this exact sentence and word position;
 *  - the referenced sense is not among the senses the source returned now (missing);
 *  - its source definition no longer matches the validated fingerprint (changed).
 * It never selects a different sense than the one the editor validated.
 */
export function validatedContextSense(
  support: readonly ContextSupport[] | undefined,
  target: ContextTarget | null,
  senses: readonly ReadingSense[]
): { sense: ReadingSense; others: ReadingSense[] } | null {
  if (!support?.length || !target) return null;
  if (target.span[0] !== target.span[1] || target.canonical || target.source || target.phraseId) return null;
  const mapping = support.find((item) => item.sentence === target.sentence && item.wordIndex === target.wordIndex);
  if (!mapping) return null;
  const sense = senses.find((candidate) => candidate.id === mapping.senseId);
  if (!sense || senseFingerprint(sense.definition) !== mapping.senseCheck) return null;
  return { sense, others: senses.filter((candidate) => candidate.id !== sense.id) };
}
