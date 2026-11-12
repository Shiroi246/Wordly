import type { ReadingSense } from "./context-sense";

/** How many meanings the chooser shows first. A presentation default, never a limit on what can be reached. */
export const MAX_SENSE_CHOICES = 4;
/** How many more each "Show more meanings" reveals. */
export const MORE_SENSE_CHOICES = 8;

/**
 * EVERY candidate the resolver kept, in the order they are offered: senses of the first candidate's lemma and part
 * of speech (the group the part-of-speech evidence favours) first, in the resolver's order, then the rest.
 * Nothing is dropped and no definition is rewritten. A presentation limit must not make a retained plausible sense
 * inaccessible, so a display window (below) only decides how much is shown at once.
 */
export function rankedChoices(candidates: readonly ReadingSense[]): ReadingSense[] {
  const lead = candidates[0];
  if (!lead) return [];
  const sameGroup = (sense: ReadingSense) => sense.lemma === lead.lemma && sense.partOfSpeech === lead.partOfSpeech;
  return [...candidates.filter(sameGroup), ...candidates.filter((sense) => !sameGroup(sense))];
}

/**
 * The window of choices shown now: the first `MAX_SENSE_CHOICES`, plus `MORE_SENSE_CHOICES` for each time the
 * learner asked for more. `remaining` is what is still hidden; it reaches 0 after enough requests, so every
 * candidate is reachable. The learner picks; nothing here is a selection or a guess.
 */
export function choiceWindow(candidates: readonly ReadingSense[], reveals = 0): { shown: ReadingSense[]; remaining: number; next: number } {
  const ranked = rankedChoices(candidates);
  const shown = ranked.slice(0, MAX_SENSE_CHOICES + Math.max(0, reveals) * MORE_SENSE_CHOICES);
  const remaining = ranked.length - shown.length;
  return { shown, remaining, next: Math.min(MORE_SENSE_CHOICES, remaining) };
}

/** The first meanings shown (the initial window). */
export function senseChoices(candidates: readonly ReadingSense[], max = MAX_SENSE_CHOICES): ReadingSense[] {
  return rankedChoices(candidates).slice(0, max);
}
