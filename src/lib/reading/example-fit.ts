/**
 * Whether a dictionary example may be shown as "Another example" for what the learner met.
 *
 * The dictionary example belongs to the headword's sense, not to the form in the Reading. For an
 * inflected or comparative form ("greater" under "great") an example that never uses that form
 * ("all creatures great and small") does not explain the encountered use, so it is suppressed.
 * Compatibility must be shown, not assumed: when it cannot be established the example is omitted.
 * Nothing is generated to fill the slot.
 */
const wordsOf = (text: string) => text.toLowerCase().match(/[a-z]+(?:['’-][a-z]+)*/g) ?? [];

function containsWords(haystack: string[], needle: string[]): boolean {
  if (needle.length === 0) return false;
  for (let start = 0; start + needle.length <= haystack.length; start++) {
    if (needle.every((word, k) => haystack[start + k] === word)) return true;
  }
  return false;
}

export function exampleForEncounter(sense: { lemma: string; example?: string }, surface: string, readingSentence: string): string | null {
  const example = sense.example?.trim();
  if (!example) return null;
  // The Reading sentence itself is shown separately, never repeated as an example.
  if (example.toLowerCase() === readingSentence.trim().toLowerCase()) return null;
  // The form met is the headword: the example demonstrates the same word.
  if (surface.trim().toLowerCase() === sense.lemma.trim().toLowerCase()) return example;
  // Otherwise the example must itself use the encountered form, as a whole word (not "limited" in "unlimited").
  return containsWords(wordsOf(example), wordsOf(surface)) ? example : null;
}
