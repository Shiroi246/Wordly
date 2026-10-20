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
 * Deterministic mock AI provider.
 *
 * The chosen scenario alone determines the evaluation. The mock never
 * analyzes, matches, or judges learner text; it only checks which submission
 * components are present. Results are NOT real evaluation.
 */

export type PracticeAiMockScenario = PracticeAiVerdict | "unavailable";

const SCENARIO_RESULTS: Record<
  PracticeAiVerdict,
  { score: number; confidence: number; feedback: string }
> = {
  "got-it": {
    score: 95,
    confidence: 0.9,
    feedback: "This fits the saved meaning.",
  },
  almost: {
    score: 65,
    confidence: 0.6,
    feedback:
      "You are close. Compare your response with the saved definition to refine it.",
  },
  "try-again": {
    score: 25,
    confidence: 0.75,
    feedback:
      "This does not fit the saved meaning yet. Compare it with the saved definition and try again.",
  },
};

/* Curated contextual question pools, keyed by exact meaningId */

const QUESTION_POOLS: Record<string, ContextualQuestion[]> = {
  "substantial-adj-1": [
    {
      id: "substantial-adj-1-contextual-1",
      meaningId: "substantial-adj-1",
      sentenceWithBlank:
        "The first payment was small, but the second was a ______ sum that covered most of the debt.",
      canonicalAnswer: "substantial",
      rationale: "The contrast with 'small' shows a large amount.",
      acceptableAlternatives: ["considerable", "sizeable"],
      difficulty: 2,
    },
    {
      id: "substantial-adj-1-contextual-2",
      meaningId: "substantial-adj-1",
      sentenceWithBlank:
        "The new factory will create a ______ number of jobs, more than ten thousand in the region alone.",
      canonicalAnswer: "substantial",
      rationale: "'More than ten thousand' shows the number is large.",
      acceptableAlternatives: ["considerable", "large"],
      difficulty: 2,
    },
    {
      id: "substantial-adj-1-contextual-3",
      meaningId: "substantial-adj-1",
      sentenceWithBlank:
        "Staff were offered a ______ pay rise, large enough that almost nobody chose to leave.",
      canonicalAnswer: "substantial",
      rationale: "'Large enough that almost nobody left' signals a big increase.",
      acceptableAlternatives: ["considerable", "generous"],
      difficulty: 3,
    },
  ],
  "substantial-adj-2": [
    {
      id: "substantial-adj-2-contextual-1",
      meaningId: "substantial-adj-2",
      sentenceWithBlank:
        "Next to the wooden shed, which a strong wind could knock over, stood a ______ stone barn with walls half a metre thick.",
      canonicalAnswer: "substantial",
      rationale: "Thick stone walls show a large, solidly built structure.",
      acceptableAlternatives: ["sturdy", "solid"],
      difficulty: 2,
    },
    {
      id: "substantial-adj-2-contextual-2",
      meaningId: "substantial-adj-2",
      sentenceWithBlank:
        "The bridge looked far too ______ to be damaged by the storm: its thick steel beams were built to carry heavy trains.",
      canonicalAnswer: "substantial",
      rationale: "Thick steel beams show a large, strongly built object.",
      acceptableAlternatives: ["sturdy", "solid"],
      difficulty: 3,
    },
  ],
};

function unavailable(
  meaningId: string,
  reason: PracticeAiUnavailable["reason"]
): PracticeAiUnavailable {
  return { status: "unavailable", meaningId, reason };
}

function componentEvaluation(
  verdict: PracticeAiVerdict
): ExplainMeaningComponentEvaluation {
  const { score, confidence, feedback } = SCENARIO_RESULTS[verdict];
  return { verdict, feedback, score, confidence };
}

function getContextualQuestions(
  scenario: PracticeAiMockScenario,
  meaning: PracticeAiMeaningContext
): ContextualQuestionResult {
  const pool = QUESTION_POOLS[meaning.meaningId];
  if (scenario === "unavailable" || !pool) {
    return unavailable(meaning.meaningId, "provider-unavailable");
  }
  return {
    status: "ready",
    meaningId: meaning.meaningId,
    questions: pool.map((question) => ({
      ...question,
      acceptableAlternatives: [...question.acceptableAlternatives],
    })),
  };
}

function evaluateExplainMeaning(
  scenario: PracticeAiMockScenario,
  meaning: PracticeAiMeaningContext,
  submission: ExplainMeaningSubmission
): ExplainMeaningResult {
  if (scenario === "unavailable") {
    return unavailable(meaning.meaningId, "provider-unavailable");
  }

  // Presence only. The learner text itself is never inspected.
  const hasExplanation = submission.explanation !== undefined;
  const hasOwnExample = submission.ownExample !== undefined;
  if (!hasExplanation && !hasOwnExample) {
    return unavailable(meaning.meaningId, "empty-response");
  }

  const { score, confidence } = SCENARIO_RESULTS[scenario];
  const evaluation: ExplainMeaningEvaluation = {
    status: "evaluated",
    meaningId: meaning.meaningId,
    overallVerdict: scenario,
    overallScore: score,
    overallConfidence: confidence,
  };
  if (hasExplanation) evaluation.explanation = componentEvaluation(scenario);
  if (hasOwnExample) evaluation.ownExample = componentEvaluation(scenario);
  return evaluation;
}

export function createMockPracticeAiProvider(
  scenario: PracticeAiMockScenario
): PracticeAiProvider {
  return {
    getContextualQuestions: async (meaning) =>
      getContextualQuestions(scenario, meaning),
    evaluateExplainMeaning: async (meaning, submission) =>
      evaluateExplainMeaning(scenario, meaning, submission),
  };
}
