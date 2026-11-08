import { WORD_PATTERN } from "./context-sense";

/** Inclusive word-index range within a sentence (see `sentenceWords`). A single word is [i, i]. */
export type WordSpan = [number, number];

interface Located {
  text: string;
  start: number;
  end: number;
}

function locateWords(sentence: string): Located[] {
  return Array.from(sentence.matchAll(WORD_PATTERN), (match) => ({
    text: match[0],
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
  }));
}

/** The sentence cut around a span, so the target can be highlighted or blanked. */
export function splitAtSpan(sentence: string, span: WordSpan): { before: string; hit: string; after: string } {
  const words = locateWords(sentence);
  const first = words[span[0]];
  const last = words[span[1]];
  if (!first || !last) return { before: sentence, hit: "", after: "" };
  return { before: sentence.slice(0, first.start), hit: sentence.slice(first.start, last.end), after: sentence.slice(last.end) };
}

/** Individual words inside a span, in order. */
export function spanWords(sentence: string, span: WordSpan): { text: string; index: number }[] {
  return locateWords(sentence)
    .map((word, index) => ({ text: word.text, index }))
    .filter((word) => word.index >= span[0] && word.index <= span[1]);
}
