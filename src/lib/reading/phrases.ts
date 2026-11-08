import type { WordSpan } from "./sentence";

/**
 * Controlled lexical units for the Urban Transport reading, where clicking a
 * single token would give the wrong learning unit. This is a hand-written list,
 * not phrase detection: replace `findPhraseSpans` (and this data) with a real
 * phrase/context resolver later. Nothing here is highlighted in the Reading;
 * a unit only appears once the learner clicks one of its words.
 */
export interface PhraseUnit {
  id: string;
  /** Dictionary-style form shown as the headword. */
  text: string;
  definition: string;
  definitionVi: string;
  /** A short controlled example different from the current Reading sentence. */
  example?: string;
  usage?: string;
  /** Matched against the sentence's lowercased words joined by single spaces. */
  pattern: RegExp;
}

export const PHRASES: PhraseUnit[] = [
  {
    id: "reading:phrase:air-conditioning",
    text: "air conditioning",
    definition: "a system or process for cooling and controlling the air inside a building or vehicle",
    definitionVi: "điều hòa không khí; hệ thống làm mát và kiểm soát không khí trong nhà hoặc xe",
    example: "The office uses air conditioning to stay cool in summer.",
    pattern: /\bair conditioning\b/g,
  },
  {
    id: "prototype:phrase:pay-attention",
    text: "pay attention",
    definition: "to give careful thought or focus to something",
    definitionVi: "chú ý đến; dành sự quan tâm cho điều gì",
    usage: "pay attention to + noun",
    pattern: /\b(?:pay|pays|paid|paying)(?: [a-z]+)? attention\b/g,
  },
  {
    id: "prototype:phrase:quality-of-life",
    text: "quality of life",
    definition: "how good and comfortable people’s everyday lives are",
    definitionVi: "chất lượng cuộc sống",
    pattern: /\bquality of life\b/g,
  },
  {
    id: "prototype:phrase:public-transport",
    text: "public transport",
    definition: "buses, trains, and other travel services that anyone can use",
    definitionVi: "giao thông công cộng",
    pattern: /\bpublic transport\b/g,
  },
  {
    id: "prototype:phrase:congestion-charge",
    text: "congestion charge",
    definition: "a fee drivers pay to enter a crowded area, meant to reduce traffic",
    definitionVi: "phí ùn tắc; khoản phí xe phải trả khi vào khu vực đông đúc",
    usage: "introduce a congestion charge",
    pattern: /\bcongestion charges?\b/g,
  },
  {
    id: "prototype:phrase:travel-habits",
    text: "travel habits",
    definition: "the usual ways a person chooses to get around",
    definitionVi: "thói quen đi lại",
    usage: "change travel habits",
    pattern: /\btravel habits?\b/g,
  },
];

export function findPhrase(id: string): PhraseUnit | undefined {
  return PHRASES.find((phrase) => phrase.id === id);
}

/** Phrase occurrences in a sentence, given its words in order. */
export function findPhraseSpans(words: string[]): { phrase: PhraseUnit; span: WordSpan }[] {
  const lower = words.map((word) => word.toLowerCase());
  const startOfWord: number[] = [];
  let joined = "";
  lower.forEach((word, index) => {
    startOfWord[index] = joined.length;
    joined += `${word} `;
  });

  const found: { phrase: PhraseUnit; span: WordSpan }[] = [];
  for (const phrase of PHRASES) {
    for (const match of joined.matchAll(phrase.pattern)) {
      const from = match.index ?? 0;
      const to = from + match[0].length;
      const first = startOfWord.findIndex((start, index) => start <= from && from < start + lower[index].length + 1);
      const last = startOfWord.findIndex((start, index) => start < to && to <= start + lower[index].length + 1);
      if (first >= 0 && last >= first) found.push({ phrase, span: [first, last] });
    }
  }
  return found;
}
