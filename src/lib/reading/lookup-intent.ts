import { sentenceWords } from "./context-sense";
import { findPhraseSpans } from "./phrases";
import type { WordSpan } from "./sentence";

/** What the learner asked to look up. This is the only place a Reading lookup query is decided. */
export interface LookupIntent {
  /** Exactly the clicked word or the selected span, lowercased. Never replaced by a larger phrase. */
  surface: string;
  span: WordSpan;
  /** Set only when an explicitly selected span is exactly a controlled phrase unit. */
  phraseId?: string;
}

/**
 * - A single token (a click) is exactly that token. No phrase, curated list or helper may widen it:
 *   clicking "conditioning" in "air conditioning" looks up "conditioning".
 * - A multi-word span (an explicit selection) is exactly that span. A controlled phrase unit is
 *   attached only when the span equals the unit's span; it never changes `surface`.
 */
export function lookupIntent(sentence: string, first: number, last: number): LookupIntent | null {
  const words = sentenceWords(sentence);
  const from = Math.min(first, last);
  const to = Math.max(first, last);
  if (!words[from] || !words[to]) return null;
  if (from === to) return { surface: words[from].toLowerCase(), span: [from, from] };

  const phrase = findPhraseSpans(words).find(({ span }) => span[0] === from && span[1] === to)?.phrase;
  return { surface: words.slice(from, to + 1).join(" ").toLowerCase(), span: [from, to], ...(phrase ? { phraseId: phrase.id } : {}) };
}
