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
  return windowOf(rankedChoices(candidates), reveals);
}

/** The same window over an already ordered list (used for the plain-meanings section, whose order is the ranked order). */
export function windowOf(ranked: readonly ReadingSense[], reveals = 0): { shown: ReadingSense[]; remaining: number; next: number } {
  const shown = ranked.slice(0, MAX_SENSE_CHOICES + Math.max(0, reveals) * MORE_SENSE_CHOICES);
  const remaining = ranked.length - shown.length;
  return { shown, remaining, next: Math.min(MORE_SENSE_CHOICES, remaining) };
}

/** The first meanings shown (the initial window). */
export function senseChoices(candidates: readonly ReadingSense[], max = MAX_SENSE_CHOICES): ReadingSense[] {
  return rankedChoices(candidates).slice(0, max);
}

/**
 * Presentation only, for an UNCERTAIN STANDALONE WORD lookup. Two independent splits of the ranked candidate set:
 *  1. the word's own meanings (`phrase` absent) vs senses filed under a phrasal verb / expression (`phrase` present);
 *  2. among the own meanings, the preferred part-of-speech group (the group the ranking already favours) vs the other groups.
 * Every list keeps the ranked relative order and nothing is dropped: plain + otherUses + expressions is exactly the ranked
 * candidate set, no sense is changed, and the preferred group is presentation priority, never a claim about the sentence
 * (the preferred POS can be wrong, so the other groups stay fully reachable). A lookup whose target is itself a multi-word
 * unit, or that has no plain sense, is not split: it is returned whole as `plain`.
 */
export function organizeChoices(candidates: readonly ReadingSense[], standaloneWord: boolean): { plain: ReadingSense[]; otherUses: { key: string; partOfSpeech: string; lemma: string; senses: ReadingSense[] }[]; expressions: ReadingSense[] } {
  const ranked = rankedChoices(candidates);
  const lemma = candidates[0]?.lemma ?? "";
  const own = ranked.filter((sense) => !sense.phrase);
  if (!standaloneWord || lemma.includes(" ") || own.length === 0) return { plain: ranked, otherUses: [], expressions: [] };
  const groups: { key: string; partOfSpeech: string; lemma: string; senses: ReadingSense[] }[] = [];
  for (const sense of own) {
    const key = `${sense.lemma}|${sense.partOfSpeech}`;
    const group = groups.find((item) => item.key === key);
    if (group) group.senses.push(sense); else groups.push({ key, partOfSpeech: sense.partOfSpeech, lemma: sense.lemma, senses: [sense] });
  }
  return { plain: groups[0].senses, otherUses: groups.slice(1), expressions: ranked.filter((sense) => sense.phrase) };
}

/** Expression senses grouped by their own `phrase` label, in first-appearance (ranked) order. */
export function groupByPhrase(senses: readonly ReadingSense[]): { phrase: string; senses: ReadingSense[] }[] {
  const groups: { phrase: string; senses: ReadingSense[] }[] = [];
  for (const sense of senses) {
    const phrase = sense.phrase ?? "";
    const group = groups.find((item) => item.phrase === phrase);
    if (group) group.senses.push(sense); else groups.push({ phrase, senses: [sense] });
  }
  return groups;
}
