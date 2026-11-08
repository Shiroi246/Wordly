import type { ReadingSense } from "./context-sense";

export const MAX_SENSE_CHOICES = 4;

/**
 * The real dictionary senses to offer when the contextual sense is uncertain. Nothing here is a
 * selection or a guess: the learner picks. Senses of the first candidate's lemma and part of
 * speech (the group the part-of-speech evidence favours) come first, in the resolver's order;
 * the rest follow. Capped, so Reading does not become the Dictionary; the caller links to the
 * Dictionary for the others. Definitions are never rewritten.
 */
export function senseChoices(candidates: readonly ReadingSense[], max = MAX_SENSE_CHOICES): ReadingSense[] {
  const lead = candidates[0];
  if (!lead) return [];
  const sameGroup = (sense: ReadingSense) => sense.lemma === lead.lemma && sense.partOfSpeech === lead.partOfSpeech;
  return [...candidates.filter(sameGroup), ...candidates.filter((sense) => !sameGroup(sense))].slice(0, max);
}
