import { createMockPracticeAiProvider } from "@/data/practice-ai-mock";
import type { SavedWordItem } from "@/types/dictionary";
import type {
  ContextualQuestion,
  ContextualQuestionResult,
  ExplainMeaningComponentEvaluation,
  ExplainMeaningEvaluation,
  ExplainMeaningResult,
  ExplainMeaningSubmission,
  PracticeAiMeaningContext,
  PracticeAiProvider,
  PracticeAiUnavailable,
  PracticeAiVerdict,
} from "@/types/practice-ai";

/**
 * Provider-independent facade for AI Practice.
 *
 * - The exact saved meaning is the learning unit; its canonical Dictionary
 *   data is what the provider receives.
 * - Provider failure or an invalid provider result becomes "unavailable".
 *   Nothing here throws, so AI never blocks Practice.
 */

/** Current provider. Swap this line to use a real provider later. */
const provider: PracticeAiProvider = createMockPracticeAiProvider("got-it");

const BLANK = "______";
const VERDICTS: readonly PracticeAiVerdict[] = [
  "got-it",
  "almost",
  "try-again",
];

function unavailable(
  meaningId: string,
  reason: PracticeAiUnavailable["reason"]
): PracticeAiUnavailable {
  return { status: "unavailable", meaningId, reason };
}

function isInRange(value: unknown, min: number, max: number): boolean {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  );
}

function isScore(value: unknown): boolean {
  return isInRange(value, 0, 100);
}

function isConfidence(value: unknown): boolean {
  return isInRange(value, 0, 1);
}

function isVerdict(value: unknown): boolean {
  return VERDICTS.includes(value as PracticeAiVerdict);
}

/** Builds provider input from the canonical saved meaning. */
export function toPracticeAiMeaningContext(
  meaning: SavedWordItem
): PracticeAiMeaningContext {
  return {
    meaningId: meaning.id,
    headword: meaning.word,
    partOfSpeech: meaning.partOfSpeech,
    canonicalDefinition: meaning.definition,
    canonicalDefinitionVi: meaning.definitionVi,
    examples: meaning.example?.trim() ? [meaning.example] : [],
  };
}

/* Context Fill Blank */

function isValidQuestion(
  question: ContextualQuestion,
  meaningId: string
): boolean {
  return (
    question.meaningId === meaningId &&
    typeof question.id === "string" &&
    question.id.length > 0 &&
    typeof question.sentenceWithBlank === "string" &&
    question.sentenceWithBlank.includes(BLANK) &&
    typeof question.canonicalAnswer === "string" &&
    question.canonicalAnswer.trim().length > 0 &&
    typeof question.rationale === "string" &&
    Array.isArray(question.acceptableAlternatives)
  );
}

/** Returns contextual fill-blank questions for one exact saved meaning. */
export async function getContextualQuestions(
  meaning: SavedWordItem
): Promise<ContextualQuestionResult> {
  try {
    const result = await provider.getContextualQuestions(
      toPracticeAiMeaningContext(meaning)
    );

    if (result.status === "unavailable") {
      return unavailable(meaning.id, result.reason);
    }
    if (
      result.meaningId !== meaning.id ||
      !Array.isArray(result.questions) ||
      result.questions.length === 0 ||
      !result.questions.every((question) =>
        isValidQuestion(question, meaning.id)
      )
    ) {
      return unavailable(meaning.id, "invalid-response");
    }
    return result;
  } catch {
    return unavailable(meaning.id, "provider-error");
  }
}

/* Explain Meaning */

function isValidComponent(
  component: ExplainMeaningComponentEvaluation | undefined
): boolean {
  return (
    component !== undefined &&
    isVerdict(component.verdict) &&
    isScore(component.score) &&
    isConfidence(component.confidence) &&
    typeof component.feedback === "string"
  );
}

function isValidEvaluation(
  evaluation: ExplainMeaningEvaluation,
  meaningId: string,
  submitted: { explanation: boolean; ownExample: boolean }
): boolean {
  return (
    evaluation.meaningId === meaningId &&
    isVerdict(evaluation.overallVerdict) &&
    isScore(evaluation.overallScore) &&
    isConfidence(evaluation.overallConfidence) &&
    submitted.explanation === (evaluation.explanation !== undefined) &&
    submitted.ownExample === (evaluation.ownExample !== undefined) &&
    (!submitted.explanation || isValidComponent(evaluation.explanation)) &&
    (!submitted.ownExample || isValidComponent(evaluation.ownExample))
  );
}

/**
 * Evaluates the learner's explanation, own example, or both for one exact
 * saved meaning. Input is trimmed; whitespace-only counts as empty. If both
 * are empty, the provider is not called and the result is unavailable.
 */
export async function evaluateExplainMeaning(
  meaning: SavedWordItem,
  submission: ExplainMeaningSubmission
): Promise<ExplainMeaningResult> {
  const explanation = submission.explanation?.trim() || undefined;
  const ownExample = submission.ownExample?.trim() || undefined;

  if (explanation === undefined && ownExample === undefined) {
    return unavailable(meaning.id, "empty-response");
  }

  const trimmed: ExplainMeaningSubmission = {};
  if (explanation !== undefined) trimmed.explanation = explanation;
  if (ownExample !== undefined) trimmed.ownExample = ownExample;

  try {
    const result = await provider.evaluateExplainMeaning(
      toPracticeAiMeaningContext(meaning),
      trimmed
    );

    if (result.status === "unavailable") {
      return unavailable(meaning.id, result.reason);
    }
    if (
      !isValidEvaluation(result, meaning.id, {
        explanation: explanation !== undefined,
        ownExample: ownExample !== undefined,
      })
    ) {
      return unavailable(meaning.id, "invalid-response");
    }
    return result;
  } catch {
    return unavailable(meaning.id, "provider-error");
  }
}
