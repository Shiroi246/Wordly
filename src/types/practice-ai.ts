/**
 * Provider-independent contracts for AI-assisted Practice.
 *
 * - The exact saved meaningId is the learning unit.
 * - The canonical Dictionary definition is the source of truth. Providers
 *   receive it as input and never replace it.
 * - Scores measure the quality of one response only. They are NOT mastery,
 *   proficiency, or learner level.
 */

export type PracticeAiVerdict = "got-it" | "almost" | "try-again";

/** Response-quality score, 0 to 100 inclusive. */
export type PracticeAiScore = number;

/** Confidence, 0 to 1 inclusive. */
export type PracticeAiConfidence = number;

export interface PracticeAiUnavailable {
  status: "unavailable";
  meaningId: string;
  reason:
    | "provider-unavailable"
    | "provider-error"
    | "invalid-response"
    | "empty-response";
}

/** Canonical Dictionary data for one exact saved meaning. */
export interface PracticeAiMeaningContext {
  meaningId: string;
  headword: string;
  partOfSpeech: string;
  canonicalDefinition: string;
  canonicalDefinitionVi?: string;
  examples: string[];
}

/* Feature 2: Context Fill Blank */

export interface ContextualQuestion {
  id: string;
  meaningId: string;
  /** Must contain "______". */
  sentenceWithBlank: string;
  /** The saved headword. */
  canonicalAnswer: string;
  /** Why the canonical answer fits this exact meaning. */
  rationale: string;
  /** Other natural answers that may also fit. */
  acceptableAlternatives: string[];
  difficulty: 1 | 2 | 3 | 4 | 5 | 6;
}

export type ContextualQuestionResult =
  | { status: "ready"; meaningId: string; questions: ContextualQuestion[] }
  | PracticeAiUnavailable;

/**
 * Contract for future wiring only. Not part of PracticeAiProvider yet.
 *
 * - answerQualityScore: how naturally and precisely the answer fits the
 *   context.
 * - targetRecalled: whether the learner produced the saved target word.
 *   A high-quality alternative has targetRecalled = false.
 */
export interface ContextualAnswerEvaluation {
  questionId: string;
  meaningId: string;
  answerQualityScore: PracticeAiScore;
  targetRecalled: boolean;
  confidence: PracticeAiConfidence;
  feedback: string;
}

/* Feature 1: Explain Meaning */

/** Learner text. At least one component must be non-empty to be evaluated. */
export interface ExplainMeaningSubmission {
  explanation?: string;
  ownExample?: string;
}

export interface ExplainMeaningComponentEvaluation {
  verdict: PracticeAiVerdict;
  feedback: string;
  score: PracticeAiScore;
  confidence: PracticeAiConfidence;
}

/** Components are present only if the learner submitted them. */
export interface ExplainMeaningEvaluation {
  status: "evaluated";
  meaningId: string;
  explanation?: ExplainMeaningComponentEvaluation;
  ownExample?: ExplainMeaningComponentEvaluation;
  overallVerdict: PracticeAiVerdict;
  overallScore: PracticeAiScore;
  overallConfidence: PracticeAiConfidence;
}

export type ExplainMeaningResult =
  | ExplainMeaningEvaluation
  | PracticeAiUnavailable;

/* Provider */

export interface PracticeAiProvider {
  getContextualQuestions(
    meaning: PracticeAiMeaningContext
  ): Promise<ContextualQuestionResult>;
  evaluateExplainMeaning(
    meaning: PracticeAiMeaningContext,
    submission: ExplainMeaningSubmission
  ): Promise<ExplainMeaningResult>;
}
