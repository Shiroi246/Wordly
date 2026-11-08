export type PracticeDifficultyLevel = 1 | 2 | 3 | 4 | 5 | 6;

export interface PracticeParaphrase {
  id: string;
  text: string;
  difficulty: PracticeDifficultyLevel;
}

export interface PracticeDistractor {
  id: string;
  definition: string;
  difficulty: PracticeDifficultyLevel;
}

export interface PracticeMeaningContent {
  meaningId: string;
  paraphrases: PracticeParaphrase[];
  distractors: PracticeDistractor[];
}

export const PRACTICE_CONTENT_BY_MEANING_ID: Record<
  string,
  PracticeMeaningContent
> = {
  "substantial-adj-1": {
    meaningId: "substantial-adj-1",
    paraphrases: [
      {
        id: "substantial-adj-1-paraphrase-1",
        text: "Considerable in amount, value, or importance.",
        difficulty: 2,
      },
      {
        id: "substantial-adj-1-paraphrase-2",
        text: "Large or significant in amount, value, or importance.",
        difficulty: 2,
      },
      {
        id: "substantial-adj-1-paraphrase-3",
        text: "Significant in quantity, value, or importance.",
        difficulty: 2,
      },
    ],
    distractors: [
      {
        id: "substantial-adj-1-distractor-1",
        definition:
          "Limited in amount, value, or importance, though still noticeable.",
        difficulty: 3,
      },
      {
        id: "substantial-adj-1-distractor-2",
        definition:
          "Noticeable, but too small in scale or consequence to matter significantly.",
        difficulty: 3,
      },
    ],
  },
  "substantial-adj-2": {
    meaningId: "substantial-adj-2",
    paraphrases: [
      {
        id: "substantial-adj-2-paraphrase-1",
        text: "Solidly built and relatively large in physical form.",
        difficulty: 2,
      },
      {
        id: "substantial-adj-2-paraphrase-2",
        text: "Large, sturdy, and strongly constructed.",
        difficulty: 2,
      },
      {
        id: "substantial-adj-2-paraphrase-3",
        text: "Large in physical size and built in a strong, solid way.",
        difficulty: 2,
      },
    ],
    distractors: [
      {
        id: "substantial-adj-2-distractor-1",
        definition:
          "Large in physical size, but lightly constructed and not especially sturdy.",
        difficulty: 3,
      },
      {
        id: "substantial-adj-2-distractor-2",
        definition:
          "Strongly built, but relatively small in physical form.",
        difficulty: 3,
      },
    ],
  },
};

export function getPracticeParaphrase(
  meaningId: string,
  variantIndex: number
): PracticeParaphrase | undefined {
  const content = PRACTICE_CONTENT_BY_MEANING_ID[meaningId];
  if (content && content.meaningId !== meaningId) {
    throw new Error(
      `Practice content "${content.meaningId}" is registered under "${meaningId}".`
    );
  }
  const paraphrases = content?.paraphrases;
  if (!paraphrases?.length) return undefined;

  const normalizedIndex =
    ((variantIndex % paraphrases.length) + paraphrases.length) %
    paraphrases.length;
  return paraphrases[normalizedIndex];
}
