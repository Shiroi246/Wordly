import { SavedWordItem } from "@/types/dictionary";
import { MOCK_WORD_ENTRY } from "@/data/mock-word";
import {
  getPracticeParaphrase,
  PRACTICE_CONTENT_BY_MEANING_ID,
} from "@/data/practice-content";

export const ACTIVE_POOL_SIZE = 5;
export const MAX_SESSION_PASSES = 100;

export type PracticeExerciseType =
  | "recall-meaning"
  | "recall-word"
  | "fill-blank"
  | "explain-meaning";

export type PracticeOutcome = "correct" | "incorrect" | "revealed" | "self-confirmed";

export interface PracticePrompt {
  id: string;
  meaningId: string;
  exerciseType: PracticeExerciseType;
  practiceWordingIndex: number;
  meaning: SavedWordItem;
}

export interface PracticeAttempt {
  promptId: string;
  meaningId: string;
  exerciseType: PracticeExerciseType;
  outcome: PracticeOutcome;
}

export interface PracticeSession {
  meanings: SavedWordItem[];
  allMeaningIds: string[];
  currentPassMeaningIds: string[];
  currentPassPosition: number;
  unresolvedMeaningIds: string[];
  quickReviewMeaningIds: string[];
  waitingMeaningIds: string[];
  clearedMeaningIds: string[];
  lastExerciseByMeaning: Map<string, PracticeExerciseType>;
  meaningQuestionCountById: Map<string, number>;
  attempts: PracticeAttempt[];
  exerciseSequence: number;
  completedPassCount: number;
  stage: "question" | "quick-review" | "complete";
}

export interface MeaningDistractor {
  id: string;
  definition: string;
}

export interface MeaningChoice extends MeaningDistractor {
  isCorrect: boolean;
  source:
    | "saved-meaning"
    | "dictionary-meaning"
    | "practice-distractor"
    | "prototype-distractor";
}

const EXERCISE_TYPES: PracticeExerciseType[] = [
  "recall-meaning",
  "explain-meaning",
  "fill-blank",
  "recall-word",
];

const PROTOTYPE_DISTRACTORS: MeaningDistractor[] = [
  {
    id: "prototype-instructor",
    definition: "A person who teaches a class of students.",
  },
  {
    id: "prototype-temperature",
    definition: "A tool used to measure temperature.",
  },
  {
    id: "prototype-singing",
    definition: "The act of singing together as a group.",
  },
];

function hasUsableExample(meaning: SavedWordItem): boolean {
  if (!meaning.example?.trim() || !meaning.word.trim()) return false;

  const escapedWord = meaning.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escapedWord}\\b`, "i").test(meaning.example);
}

/**
 * The saved meaning's real example sentence, used as sense-defining context.
 * Explanatory glosses such as "[=made, caused]" are stripped for display only.
 */
export function getMeaningContext(meaning: SavedWordItem): string | null {
  const context = meaning.example
    ?.replace(/\s*\[=[^\]]*\]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return context || null;
}

export function getBlankedExample(meaning: SavedWordItem): string | null {
  if (!hasUsableExample(meaning)) return null;

  const escapedWord = meaning.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return meaning.example!.replace(
    new RegExp(`\\b${escapedWord}\\b`, "i"),
    "______"
  );
}

export function createPracticeSession(
  meanings: SavedWordItem[],
  random: () => number = Math.random
): PracticeSession {
  const uniqueMeanings = Array.from(
    new Map(meanings.map((meaning) => [meaning.id, meaning])).values()
  );
  const shuffledMeanings = [...uniqueMeanings];

  for (let index = shuffledMeanings.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(random() * (index + 1));
    [shuffledMeanings[index], shuffledMeanings[randomIndex]] = [
      shuffledMeanings[randomIndex],
      shuffledMeanings[index],
    ];
  }

  const allMeaningIds = shuffledMeanings.map((meaning) => meaning.id);

  return {
    meanings: uniqueMeanings,
    allMeaningIds,
    currentPassMeaningIds: allMeaningIds.slice(0, ACTIVE_POOL_SIZE),
    currentPassPosition: 0,
    unresolvedMeaningIds: [],
    quickReviewMeaningIds: [],
    waitingMeaningIds: allMeaningIds.slice(ACTIVE_POOL_SIZE),
    clearedMeaningIds: [],
    lastExerciseByMeaning: new Map(),
    meaningQuestionCountById: new Map(),
    attempts: [],
    exerciseSequence: 0,
    completedPassCount: 0,
    stage: "question",
  };
}

function getEligibleExerciseTypes(
  meaning: SavedWordItem
): PracticeExerciseType[] {
  return EXERCISE_TYPES.filter(
    (exerciseType) => {
      if (exerciseType === "fill-blank") return hasUsableExample(meaning);
      // Explain without context would show only an ambiguous headword.
      if (exerciseType === "explain-meaning") {
        return getMeaningContext(meaning) !== null;
      }
      return true;
    }
  );
}

function chooseExerciseType(
  session: PracticeSession,
  meaning: SavedWordItem
): PracticeExerciseType {
  const eligibleTypes = getEligibleExerciseTypes(meaning);
  const previousType = session.lastExerciseByMeaning.get(meaning.id);

  if (previousType) {
    const previousIndex = EXERCISE_TYPES.indexOf(previousType);
    for (let offset = 1; offset < EXERCISE_TYPES.length; offset += 1) {
      const candidate =
        EXERCISE_TYPES[(previousIndex + offset) % EXERCISE_TYPES.length];
      if (eligibleTypes.includes(candidate)) return candidate;
    }
  }

  for (let offset = 0; offset < EXERCISE_TYPES.length; offset += 1) {
    const candidate =
      EXERCISE_TYPES[
        (session.exerciseSequence + offset) % EXERCISE_TYPES.length
      ];
    if (eligibleTypes.includes(candidate)) return candidate;
  }

  return "recall-meaning";
}

export function getNextPracticePrompt(
  session: PracticeSession
): { session: PracticeSession; prompt: PracticePrompt } | null {
  if (session.stage !== "question") return null;

  const meaningId =
    session.currentPassMeaningIds[session.currentPassPosition];
  if (!meaningId) return null;

  const meaning = session.meanings.find((item) => item.id === meaningId);
  if (!meaning) {
    throw new Error(`Practice meaning "${meaningId}" is missing from the session.`);
  }

  const exerciseType = chooseExerciseType(session, meaning);
  const lastExerciseByMeaning = new Map(session.lastExerciseByMeaning);
  lastExerciseByMeaning.set(meaningId, exerciseType);
  const meaningQuestionCountById = new Map(session.meaningQuestionCountById);
  const practiceWordingIndex =
    meaningQuestionCountById.get(meaningId) ?? 0;
  if (exerciseType === "recall-meaning") {
    meaningQuestionCountById.set(meaningId, practiceWordingIndex + 1);
  }
  const nextSession = {
    ...session,
    lastExerciseByMeaning,
    meaningQuestionCountById,
    exerciseSequence: session.exerciseSequence + 1,
  };

  return {
    session: nextSession,
    prompt: {
      id: `${meaningId}:${session.completedPassCount + 1}:${exerciseType}`,
      meaningId,
      exerciseType,
      practiceWordingIndex,
      meaning,
    },
  };
}

export function recordPracticeAttempt(
  session: PracticeSession,
  prompt: PracticePrompt,
  outcome: PracticeOutcome
): PracticeSession {
  if (
    session.stage !== "question" ||
    session.currentPassMeaningIds[session.currentPassPosition] !==
      prompt.meaningId
  ) {
    throw new Error(
      `Practice prompt "${prompt.id}" does not match the current pass position.`
    );
  }

  const attempts = [
    ...session.attempts,
    {
      promptId: prompt.id,
      meaningId: prompt.meaningId,
      exerciseType: prompt.exerciseType,
      outcome,
    },
  ];
  const unresolvedMeaningIds =
    outcome === "correct" || outcome === "self-confirmed"
      ? session.unresolvedMeaningIds
      : [...session.unresolvedMeaningIds, prompt.meaningId];
  const clearedMeaningIds =
    outcome === "correct" || outcome === "self-confirmed"
      ? [...session.clearedMeaningIds, prompt.meaningId]
      : session.clearedMeaningIds;

  return {
    ...session,
    currentPassPosition: session.currentPassPosition + 1,
    unresolvedMeaningIds,
    clearedMeaningIds,
    attempts,
  };
}

function startPass(
  session: PracticeSession,
  meaningIds: string[],
  waitingMeaningIds: string[],
  completedPassCount: number
): PracticeSession {
  return {
    ...session,
    currentPassMeaningIds: meaningIds,
    currentPassPosition: 0,
    unresolvedMeaningIds: [],
    quickReviewMeaningIds: [],
    waitingMeaningIds,
    completedPassCount,
    stage: "question",
  };
}

export function advancePracticePass(
  session: PracticeSession
): PracticeSession {
  if (session.stage !== "question") {
    throw new Error("Cannot advance Practice before the current pass is complete.");
  }
  if (session.currentPassPosition < session.currentPassMeaningIds.length) {
    return session;
  }
  if (session.currentPassPosition > session.currentPassMeaningIds.length) {
    throw new Error("The current Practice pass position is out of range.");
  }

  const completedPassCount = session.completedPassCount + 1;
  const unresolvedMeaningIds = [...session.unresolvedMeaningIds];

  if (completedPassCount >= MAX_SESSION_PASSES) {
    return {
      ...session,
      completedPassCount,
      stage: "complete",
    };
  }

  if (unresolvedMeaningIds.length > 0) {
    return {
      ...session,
      completedPassCount,
      quickReviewMeaningIds: unresolvedMeaningIds,
      stage: "quick-review",
    };
  }

  if (session.waitingMeaningIds.length === 0) {
    return {
      ...session,
      completedPassCount,
      stage: "complete",
    };
  }

  const nextPassMeaningIds = session.waitingMeaningIds.slice(
    0,
    ACTIVE_POOL_SIZE
  );
  const waitingMeaningIds = session.waitingMeaningIds.slice(
    nextPassMeaningIds.length
  );

  return startPass(
    session,
    nextPassMeaningIds,
    waitingMeaningIds,
    completedPassCount
  );
}

export function continuePracticeAfterReview(
  session: PracticeSession
): PracticeSession {
  if (
    session.stage !== "quick-review" ||
    session.quickReviewMeaningIds.length === 0
  ) {
    throw new Error("Practice can continue only after a non-empty Quick Review.");
  }

  const nextPassMeaningIds = [
    ...session.quickReviewMeaningIds,
    ...session.waitingMeaningIds,
  ].slice(0, ACTIVE_POOL_SIZE);
  const waitingMeaningIds = session.waitingMeaningIds.slice(
    Math.max(0, ACTIVE_POOL_SIZE - session.quickReviewMeaningIds.length)
  );

  return startPass(
    session,
    nextPassMeaningIds,
    waitingMeaningIds,
    session.completedPassCount
  );
}

export function getSessionOutstandingCount(session: PracticeSession): number {
  return session.allMeaningIds.length - session.clearedMeaningIds.length;
}

export function getSessionMeanings(
  session: PracticeSession,
  meaningIds: readonly string[]
): SavedWordItem[] {
  const meaningsById = new Map(
    session.meanings.map((meaning) => [meaning.id, meaning])
  );

  return meaningIds.map((meaningId) => {
    const meaning = meaningsById.get(meaningId);
    if (!meaning) {
      throw new Error(`Practice meaning "${meaningId}" is missing from the session.`);
    }
    return meaning;
  });
}

export function getMeaningChoices(
  meaning: SavedWordItem,
  savedMeanings: readonly SavedWordItem[] = [],
  wordingIndex = 0,
  // Without a context sentence, other real senses of the same word would be
  // equally valid answers, so they are left out of the choices.
  includeSameWordSenses = true
): MeaningChoice[] {
  const sameWordMeanings = (includeSameWordSenses ? savedMeanings : [])
    .filter(
      (candidate) =>
        candidate.id !== meaning.id &&
        candidate.word.toLocaleLowerCase() === meaning.word.toLocaleLowerCase()
    )
    .map((candidate) => ({
      id: candidate.id,
      definition:
        getPracticeParaphrase(candidate.id, wordingIndex)?.text ??
        candidate.definition,
      isCorrect: false,
      source: "saved-meaning" as const,
    }));
  const dictionaryMeanings =
    includeSameWordSenses &&
    MOCK_WORD_ENTRY.word.toLocaleLowerCase() ===
      meaning.word.toLocaleLowerCase()
      ? MOCK_WORD_ENTRY.meanings
          .filter((candidate) => candidate.id !== meaning.id)
          .map((candidate) => ({
            id: candidate.id,
            definition:
              getPracticeParaphrase(candidate.id, wordingIndex)?.text ??
              candidate.definition,
            isCorrect: false,
            source: "dictionary-meaning" as const,
          }))
      : [];
  const correctChoice: MeaningChoice = {
    id: meaning.id,
    definition:
      getPracticeParaphrase(meaning.id, wordingIndex)?.text ??
      meaning.definition,
    isCorrect: true,
    source: "saved-meaning",
  };
  const realSenseChoices: MeaningChoice[] = [
    ...sameWordMeanings,
    ...dictionaryMeanings,
  ].filter(
    (choice, index, all) =>
      all.findIndex(
        (candidate) =>
          candidate.id === choice.id ||
          candidate.definition.trim().toLocaleLowerCase() ===
            choice.definition.trim().toLocaleLowerCase()
      ) === index
  );
  const curatedDistractors: MeaningChoice[] = (
    PRACTICE_CONTENT_BY_MEANING_ID[meaning.id]?.distractors ?? []
  ).map((distractor) => ({
    id: `practice-distractor:${distractor.id}`,
    definition: distractor.definition,
    isCorrect: false,
    source: "practice-distractor",
  }));

  const choices: MeaningChoice[] = [
    correctChoice,
    ...realSenseChoices,
    ...curatedDistractors,
  ]
    .filter(
      (choice, index, all) =>
        all.findIndex(
          (candidate) =>
            candidate.id === choice.id ||
            candidate.definition.trim().toLocaleLowerCase() ===
              choice.definition.trim().toLocaleLowerCase()
        ) === index
    )
    .slice(0, 4);

  if (choices.length < 2) {
    for (const distractor of PROTOTYPE_DISTRACTORS) {
      if (choices.length >= 2) break;
      if (
        !choices.some(
          (candidate) =>
            candidate.definition.trim().toLocaleLowerCase() ===
            distractor.definition.trim().toLocaleLowerCase()
        )
      ) {
        choices.push({
          ...distractor,
          isCorrect: false,
          source: "prototype-distractor",
        });
      }
    }
  }

  const correctIndex = choices.findIndex((choice) => choice.isCorrect);
  if (correctIndex < 0) {
    throw new Error(`Saved meaning "${meaning.id}" is missing from its choices.`);
  }

  const correctChoiceAtIndex = choices[correctIndex];
  const otherChoices = choices.filter((choice) => !choice.isCorrect);
  const stablePosition =
    [...meaning.id].reduce(
      (total, character) => total + character.charCodeAt(0),
      wordingIndex
    ) % choices.length;
  otherChoices.splice(stablePosition, 0, correctChoiceAtIndex);
  return otherChoices;
}

export function normalizeAnswer(answer: string): string {
  return answer.trim().toLocaleLowerCase();
}

export function isCloseSpellingAttempt(
  answer: string,
  target: string
): boolean {
  const learnerAnswer = normalizeAnswer(answer);
  const correctAnswer = normalizeAnswer(target);
  if (!learnerAnswer || !correctAnswer || learnerAnswer === correctAnswer) {
    return false;
  }

  let previousRow = Array.from(
    { length: correctAnswer.length + 1 },
    (_, index) => index
  );

  for (let row = 1; row <= learnerAnswer.length; row += 1) {
    const currentRow = [row];
    for (let column = 1; column <= correctAnswer.length; column += 1) {
      currentRow[column] = Math.min(
        currentRow[column - 1] + 1,
        previousRow[column] + 1,
        previousRow[column - 1] +
          (learnerAnswer[row - 1] === correctAnswer[column - 1] ? 0 : 1)
      );
    }
    previousRow = currentRow;
  }

  return previousRow[correctAnswer.length] <= Math.max(1, Math.floor(correctAnswer.length * 0.2));
}

export function getSpellingDifference(
  answer: string,
  target: string
): { answer: string[]; target: string[] } {
  const leadingWhitespace = answer.match(/^\s*/)?.[0] ?? "";
  const trailingWhitespace = answer.match(/\s*$/)?.[0] ?? "";
  const trimmedAnswer = answer.trim();
  const trimmedTarget = target.trim();
  const normalizedAnswer = normalizeAnswer(trimmedAnswer);
  const normalizedTarget = normalizeAnswer(trimmedTarget);
  let prefixLength = 0;

  while (
    prefixLength < normalizedAnswer.length &&
    prefixLength < normalizedTarget.length &&
    normalizedAnswer[prefixLength] === normalizedTarget[prefixLength]
  ) {
    prefixLength += 1;
  }

  let suffixLength = 0;
  while (
    suffixLength < normalizedAnswer.length - prefixLength &&
    suffixLength < normalizedTarget.length - prefixLength &&
    normalizedAnswer[normalizedAnswer.length - suffixLength - 1] ===
      normalizedTarget[normalizedTarget.length - suffixLength - 1]
  ) {
    suffixLength += 1;
  }

  return {
    answer: [
      `${leadingWhitespace}${trimmedAnswer.slice(0, prefixLength)}`,
      trimmedAnswer.slice(prefixLength, trimmedAnswer.length - suffixLength),
      `${trimmedAnswer.slice(trimmedAnswer.length - suffixLength)}${trailingWhitespace}`,
    ],
    target: [
      trimmedTarget.slice(0, prefixLength),
      trimmedTarget.slice(prefixLength, trimmedTarget.length - suffixLength),
      trimmedTarget.slice(trimmedTarget.length - suffixLength),
    ],
  };
}
