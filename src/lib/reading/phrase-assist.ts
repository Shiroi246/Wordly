import { sentenceWords } from "./context-sense";
import type { LexicalSource, LexicalUnit } from "./lexical-unit";
import { findPhraseSpans } from "./phrases";
import type { WordSpan } from "./sentence";

export interface PhraseSuggestion {
  /** The words as written in the sentence ("taken place"): what the learner is offered. */
  text: string;
  span: WordSpan;
  /** The dictionary form of the unit ("take place"); differs from `text` only after normalisation. */
  canonical: string;
  /** Which dictionary the unit comes from; never merged. */
  source: LexicalSource;
}

const MAX_SUGGESTIONS = 2;

/**
 * Larger units to offer after the learner clicks ONE word. The click itself never changes: the lookup
 * stays the exact token until the learner chooses a suggestion.
 *
 * Only units with evidence are offered (`units` come from verified Merriam-Webster data):
 *   - a unit MW defines is offered;
 *   - a unit MW merely mentions is offered only when Reading's own curated unit for exactly that span
 *     supplies the meaning, so the MW evidence is corroboration and never a meaning by itself;
 *   - a curated phrase with no MW evidence is NOT offered (it stays available by selecting it).
 * Nothing is generated from adjacent words.
 */
export function phraseSuggestions(sentence: string, units: readonly LexicalUnit[]): PhraseSuggestion[] {
  const curated = findPhraseSpans(sentenceWords(sentence));
  const found = new Map<string, PhraseSuggestion>();

  for (const unit of units) {
    const corroboratesCurated = curated.some(({ phrase, span }) => span[0] === unit.span[0] && span[1] === unit.span[1] && phrase.text === unit.canonical);
    if (unit.tier !== "defined" && !corroboratesCurated) continue;
    found.set(`${unit.span[0]},${unit.span[1]}`, { text: unit.surface, span: unit.span, canonical: unit.canonical, source: unit.source });
  }
  // Wider units first: they are the more specific lexical item.
  return [...found.values()].sort((a, b) => b.span[1] - b.span[0] - (a.span[1] - a.span[0]) || a.span[0] - b.span[0]).slice(0, MAX_SUGGESTIONS);
}
