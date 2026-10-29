import { SavedWordItem } from "@/types/dictionary";
import { getPracticeParaphrase } from "@/data/practice-content";

export const ACTIVE_POOL_SIZE = 5;
export const MAX_SESSION_PASSES = 100;
// In-memory only: after this many misses of one meaning in a single run it is
// not retried again in that run. Its needsAnotherLook flag stays true.
export const MAX_MISSES_PER_MEANING = 3;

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

export interface MeaningChoice {
  id: string;
  definition: string;
  isCorrect: boolean;
  source: "saved-meaning";
}

const EXERCISE_TYPES: PracticeExerciseType[] = [
  "recall-meaning",
  "explain-meaning",
  "fill-blank",
  "recall-word",
];

/** Choose Meaning shows the correct meaning plus 2 to 3 real distractors. */
export const MIN_CHOICE_DISTRACTORS = 2;
export const MAX_CHOICE_DISTRACTORS = 3;

// Merriam-Webster explanatory gloss, e.g. "[=made, caused]". Only the "[="
// form is removed (one level of nested brackets tolerated); other bracketed
// text is left alone.
const DICTIONARY_GLOSS = /\s*\[\s*=(?:[^[\]]|\[[^\]]*\])*\]/g;

/**
 * Practice-only cleanup of a dictionary example: removes "[=...]" glosses and
 * the whitespace around them. The stored example is never modified.
 */
export function cleanPracticeExample(example: string): string {
  return example
    .replace(DICTIONARY_GLOSS, "")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * The single source of example/context text for every Practice surface:
 * the saved meaning's real example, cleaned. Null when nothing meaningful
 * remains, so callers fall back to their no-context behavior.
 */
export function getMeaningContext(meaning: SavedWordItem): string | null {
  const cleaned = meaning.example ? cleanPracticeExample(meaning.example) : "";
  return cleaned || null;
}

function hasUsableExample(meaning: SavedWordItem): boolean {
  const context = getMeaningContext(meaning);
  if (!context || !meaning.word.trim()) return false;

  const escapedWord = meaning.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escapedWord}\\b`, "i").test(context);
}

export function getBlankedExample(meaning: SavedWordItem): string | null {
  const context = getMeaningContext(meaning);
  if (!context || !hasUsableExample(meaning)) return null;

  const escapedWord = meaning.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return context.replace(new RegExp(`\\b${escapedWord}\\b`, "i"), "______");
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(random() * (index + 1));
    [result[index], result[randomIndex]] = [result[randomIndex], result[index]];
  }
  return result;
}

/**
 * The total Practice queue: every exact saved meaning, in priority order.
 *
 * Tiers, from learning state already stored on each saved meaning:
 *   Review: hasPracticed === true && needsAnotherLook === true
 *   New:    hasPracticed !== true
 *   Normal: hasPracticed === true && needsAnotherLook !== true
 *
 * The queue is Review, then New, then Normal, shuffled inside each tier.
 * Nothing is dropped: the queue is worked through in batches of
 * ACTIVE_POOL_SIZE. Meanings are never merged by headword, and the input
 * array is not mutated.
 */
export function buildPracticeQueue(
  meanings: readonly SavedWordItem[],
  random: () => number = Math.random
): SavedWordItem[] {
  const unique = Array.from(
    new Map(meanings.map((meaning) => [meaning.id, meaning])).values()
  );
  const review = unique.filter(
    (meaning) => meaning.hasPracticed === true && meaning.needsAnotherLook === true
  );
  const fresh = unique.filter((meaning) => meaning.hasPracticed !== true);
  const normal = unique.filter(
    (meaning) => meaning.hasPracticed === true && meaning.needsAnotherLook !== true
  );

  return [
    ...shuffled(review, random),
    ...shuffled(fresh, random),
    ...shuffled(normal, random),
  ];
}

export function createPracticeSession(
  meanings: SavedWordItem[],
  random: () => number = Math.random
): PracticeSession {
  // session.meanings holds every saved meaning (Choose uses them all as
  // distractor candidates); allMeaningIds is the ordered total queue.
  const uniqueMeanings = Array.from(
    new Map(meanings.map((meaning) => [meaning.id, meaning])).values()
  );
  const allMeaningIds = buildPracticeQueue(uniqueMeanings, random).map(
    (meaning) => meaning.id
  );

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
  meaning: SavedWordItem,
  savedMeanings: readonly SavedWordItem[]
): PracticeExerciseType[] {
  return EXERCISE_TYPES.filter(
    (exerciseType) => {
      // Choose needs context and real distractors from saved vocabulary.
      if (exerciseType === "recall-meaning") {
        return canChooseMeaning(meaning, savedMeanings);
      }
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
  const eligibleTypes = getEligibleExerciseTypes(meaning, session.meanings);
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

  // Recall is always eligible; Choose may not be.
  return "recall-word";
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

/** Misses of one meaning in this run, from the in-memory attempt log. */
function getMissCount(session: PracticeSession, meaningId: string): number {
  return session.attempts.filter(
    (attempt) =>
      attempt.meaningId === meaningId &&
      attempt.outcome !== "correct" &&
      attempt.outcome !== "self-confirmed"
  ).length;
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

  // Missed meanings lead the next batch, unless they have used up their
  // in-run retries; those stay unresolved (and flagged) for a later run.
  const retryMeaningIds = session.quickReviewMeaningIds.filter(
    (meaningId) => getMissCount(session, meaningId) < MAX_MISSES_PER_MEANING
  );
  const nextPassMeaningIds = [
    ...retryMeaningIds,
    ...session.waitingMeaningIds,
  ].slice(0, ACTIVE_POOL_SIZE);

  if (nextPassMeaningIds.length === 0) {
    return { ...session, stage: "complete" };
  }

  const waitingMeaningIds = session.waitingMeaningIds.slice(
    Math.max(0, ACTIVE_POOL_SIZE - retryMeaningIds.length)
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

function normalizeDefinition(definition: string): string {
  return definition
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function choiceDefinition(
  meaning: SavedWordItem,
  wordingIndex: number
): string {
  return (
    getPracticeParaphrase(meaning.id, wordingIndex)?.text ?? meaning.definition
  );
}

// Deterministic spread, so different questions see different distractors
// without any randomness at render time.
function distractorRank(
  targetId: string,
  candidateId: string,
  wordingIndex: number
): number {
  let hash = wordingIndex;
  for (const character of `${targetId}|${candidateId}`) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return hash;
}

/**
 * Real distractors for a Choose Meaning question, from saved meanings only.
 *
 * Candidate tiers, best first:
 *   0. other saved senses of the same headword (sense discrimination)
 *   1. other words with the same part of speech
 *   2. other words with a different part of speech
 * Within a tier the order is a deterministic hash of target and candidate.
 * Candidates whose normalized definition matches the target's or an already
 * chosen one are skipped. At most MAX_CHOICE_DISTRACTORS are returned.
 */
export function getChoiceDistractors(
  meaning: SavedWordItem,
  savedMeanings: readonly SavedWordItem[],
  wordingIndex = 0
): SavedWordItem[] {
  const targetWord = meaning.word.trim().toLocaleLowerCase();
  const targetPartOfSpeech = meaning.partOfSpeech.trim().toLocaleLowerCase();
  const seenIds = new Set([meaning.id]);
  const seenDefinitions = new Set([
    normalizeDefinition(choiceDefinition(meaning, wordingIndex)),
  ]);

  const tierOf = (candidate: SavedWordItem) =>
    candidate.word.trim().toLocaleLowerCase() === targetWord
      ? 0
      : candidate.partOfSpeech.trim().toLocaleLowerCase() ===
          targetPartOfSpeech
        ? 1
        : 2;

  const ranked = savedMeanings
    .filter((candidate) => candidate.id !== meaning.id)
    .map((candidate) => ({
      candidate,
      tier: tierOf(candidate),
      rank: distractorRank(meaning.id, candidate.id, wordingIndex),
    }))
    .sort(
      (a, b) =>
        a.tier - b.tier ||
        a.rank - b.rank ||
        a.candidate.id.localeCompare(b.candidate.id)
    );

  const distractors: SavedWordItem[] = [];
  for (const { candidate } of ranked) {
    if (distractors.length >= MAX_CHOICE_DISTRACTORS) break;
    if (seenIds.has(candidate.id)) continue;
    const normalized = normalizeDefinition(
      choiceDefinition(candidate, wordingIndex)
    );
    if (!normalized || seenDefinitions.has(normalized)) continue;
    seenIds.add(candidate.id);
    seenDefinitions.add(normalized);
    distractors.push(candidate);
  }
  return distractors;
}

/**
 * Choose Meaning needs context for the target and at least
 * MIN_CHOICE_DISTRACTORS real distractors. The count does not depend on the
 * wording index, so eligibility and the question built later always agree.
 */
export function canChooseMeaning(
  meaning: SavedWordItem,
  savedMeanings: readonly SavedWordItem[]
): boolean {
  return (
    getMeaningContext(meaning) !== null &&
    getChoiceDistractors(meaning, savedMeanings).length >=
      MIN_CHOICE_DISTRACTORS
  );
}

export function getMeaningChoices(
  meaning: SavedWordItem,
  savedMeanings: readonly SavedWordItem[] = [],
  wordingIndex = 0
): MeaningChoice[] {
  const distractors: MeaningChoice[] = getChoiceDistractors(
    meaning,
    savedMeanings,
    wordingIndex
  ).map((candidate) => ({
    id: candidate.id,
    definition: choiceDefinition(candidate, wordingIndex),
    isCorrect: false,
    source: "saved-meaning",
  }));
  const correctChoice: MeaningChoice = {
    id: meaning.id,
    definition: choiceDefinition(meaning, wordingIndex),
    isCorrect: true,
    source: "saved-meaning",
  };

  // Correct answer position is stable per meaning and wording index.
  const stablePosition =
    [...meaning.id].reduce(
      (total, character) => total + character.charCodeAt(0),
      wordingIndex
    ) %
    (distractors.length + 1);
  const choices = [...distractors];
  choices.splice(stablePosition, 0, correctChoice);
  return choices;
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
