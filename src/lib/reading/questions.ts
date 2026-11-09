/**
 * Reading Questions: content model and the small amount of state logic behind "Check your understanding".
 *
 * Questions check understanding of the passage. They never save vocabulary, never create Practice items and
 * never say which word the learner does not know: a wrong or unanswered question only means the evidence
 * region deserves another look. Pure logic, no React: the interaction is built on top of it.
 */

/** support / contradiction have an exact span; absence-region (Not Given) points at a region and has NO span. */
export type EvidenceKind = "support" | "contradiction" | "absence-region";

export interface QuestionEvidence {
  kind: EvidenceKind;
  /** Zero-based index of the passage paragraph the learner is returned to. */
  paragraph: number;
  /** Exact substrings of that paragraph. Authored, never fabricated; absent for absence-region. */
  spans?: string[];
}

export interface QuestionOption {
  id: string;
  text: string;
  textVi: string;
}

/** Authoring notes only. Never shown to the learner: a wrong answer is not a vocabulary diagnosis. */
export interface QuestionDiagnostic {
  lexicalUnits: string[];
  discourse: string;
  possibleBreakdowns: string[];
}

interface QuestionBase {
  id: string;
  /** Authoring label: what the question is about (contradiction, cause/effect, ...). */
  skill: string;
  prompt: string;
  promptVi: string;
  instruction?: string;
  instructionVi?: string;
  evidence: QuestionEvidence;
  /** Shown only when the answer is revealed. The shortest accurate explanation, in simple English. */
  explanation: string;
  explanationVi: string;
  diagnostic: QuestionDiagnostic;
}

/** The one choice primitive: True / False / Not Given and multiple choice. */
export interface ChoiceQuestion extends QuestionBase {
  type: "true-false-not-given" | "multiple-choice";
  options: QuestionOption[];
  answer: string;
}

/** The one text primitive: sentence completion. */
export interface TextQuestion extends QuestionBase {
  type: "sentence-completion";
  accepted: string[];
}

export type ReadingQuestion = ChoiceQuestion | TextQuestion;

export const isChoiceQuestion = (question: ReadingQuestion): question is ChoiceQuestion => "options" in question;

export const TRUE_FALSE_NOT_GIVEN: QuestionOption[] = [
  { id: "true", text: "True", textVi: "Đúng" },
  { id: "false", text: "False", textVi: "Sai" },
  { id: "not-given", text: "Not Given", textVi: "Không được đề cập" },
];

/** Lowercase, drop punctuation, collapse spaces: "  Ran  Alongside. " matches "ran alongside". */
export function normalizeAnswer(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}

export function isCorrectAnswer(question: ReadingQuestion, answer: string): boolean {
  if (answer.trim() === "") return false;
  if (isChoiceQuestion(question)) return answer === question.answer;
  const given = normalizeAnswer(answer);
  return question.accepted.some((accepted) => normalizeAnswer(accepted) === given);
}

/** The text of the correct answer, for revealing it after a retry. */
export function correctAnswerText(question: ReadingQuestion): string {
  if (isChoiceQuestion(question)) return question.options.find((option) => option.id === question.answer)?.text ?? "";
  return question.accepted[0] ?? "";
}

/**
 * open: not checked yet. review: checked, wrong or unanswered; the answer is NOT revealed.
 * correct / revealed: resolved; the answer is locked.
 */
export type QuestionStatus = "open" | "review" | "correct" | "revealed";

export interface QuestionProgress {
  answer: string;
  status: QuestionStatus;
  /** Checks that counted for this question (1 = first check; a failed meaningful retry is the second). */
  checks: number;
  /** The answer changed, or the evidence was reviewed, since the last check: a check now is a retry. */
  dirty: boolean;
  /** The learner has gone back to this question's evidence. Only this unlocks the reveal of a still-wrong answer. */
  reviewed: boolean;
  /** Needed another look: not correct at its first check. Used only for the restrained completion line. */
  needed: boolean;
}

export type QuestionSetState = Record<string, QuestionProgress>;

/** A still-wrong retry reveals the answer only after the evidence was reviewed. At most two counted checks reveal; no third try. */
export const MAX_CHECKS = 2;

export function createQuestionState(questions: readonly ReadingQuestion[]): QuestionSetState {
  return Object.fromEntries(questions.map((question) => [question.id, { answer: "", status: "open" as QuestionStatus, checks: 0, dirty: false, reviewed: false, needed: false }]));
}

const locked = (progress: QuestionProgress) => progress.status === "correct" || progress.status === "revealed";

/** Answers may be given and changed in any order, until a question is resolved. Nothing is graded here. */
export function setAnswer(state: QuestionSetState, id: string, answer: string): QuestionSetState {
  const current = state[id];
  if (!current || locked(current) || current.answer === answer) return state;
  return { ...state, [id]: { ...current, answer, dirty: current.status === "review" ? true : current.dirty } };
}

/** The learner went back to the evidence for this question. Counts as a retry once they check again, and unlocks the reveal. */
export function markReviewed(state: QuestionSetState, id: string): QuestionSetState {
  const current = state[id];
  if (!current || current.status !== "review" || current.reviewed) return state;
  return { ...state, [id]: { ...current, dirty: true, reviewed: true } };
}

/** Whether "Check answers" / "Check again" can change anything. */
export function canCheck(state: QuestionSetState): boolean {
  return Object.values(state).some((progress) => progress.status === "open" || (progress.status === "review" && progress.dirty));
}

/**
 * Check every question that can be checked. First check: correct is marked, anything else (including an
 * unanswered question) goes to review without revealing the answer. A retry that follows a review or a changed
 * answer: correct is marked (no review needed). Still wrong: the answer is revealed only if this question's evidence
 * was reviewed; otherwise it stays in review with the answer hidden. An unchanged, unreviewed question is left alone.
 */
export function checkAnswers(state: QuestionSetState, questions: readonly ReadingQuestion[]): QuestionSetState {
  const next: QuestionSetState = { ...state };
  for (const question of questions) {
    const current = state[question.id];
    if (!current) continue;
    if (current.status === "open") {
      const correct = isCorrectAnswer(question, current.answer);
      next[question.id] = { ...current, status: correct ? "correct" : "review", checks: 1, dirty: false, reviewed: false, needed: !correct };
    } else if (current.status === "review" && current.dirty) {
      const correct = isCorrectAnswer(question, current.answer);
      const status: QuestionStatus = correct ? "correct" : current.reviewed ? "revealed" : "review";
      next[question.id] = { ...current, status, checks: current.checks + 1, dirty: false };
    }
  }
  return next;
}

export function isResolved(progress: QuestionProgress): boolean {
  return locked(progress);
}

export function allResolved(state: QuestionSetState): boolean {
  const all = Object.values(state);
  return all.length > 0 && all.every(isResolved);
}

export function needAnotherLookCount(state: QuestionSetState): number {
  return Object.values(state).filter((progress) => progress.needed).length;
}

/**
 * What the passage needs in order to orient the learner. Deliberately the same shape for every kind: the
 * evidence region is the paragraph, and nothing here (no kind, no answer, no explanation) can show the answer.
 */
export interface EvidenceView {
  questionId: string;
  paragraph: number;
}

export function evidenceView(question: ReadingQuestion): EvidenceView {
  return { questionId: question.id, paragraph: question.evidence.paragraph };
}
