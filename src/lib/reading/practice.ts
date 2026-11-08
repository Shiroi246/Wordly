import { NEW_CONTEXTS, type NewContext } from "@/data/new-contexts";
import { SENTENCE_USE } from "@/data/sentence-use";
import { urbanWords } from "@/data/urban-transport";
import { clickedForm, learnerGloss, reinforcingExample, type SessionMeaning } from "./session";

/**
 * Day 0 Practice for the meanings saved from this Reading.
 *
 * Two separable parts:
 *  - `chooseTasks`: the SAMPLING STRATEGY (which meaning gets which task type).
 *    Change this after user testing; nothing else depends on it.
 *  - `buildTask`: turns one (meaning, kind) into an actual question.
 *
 * Answer keys always come from the saved meaning's dictionary sense id. Learner
 * facing glosses (`learnerGloss`) are presentation only.
 */

export type TaskKind = "word-to-meaning" | "meaning-to-word" | "context" | "sentence-use";

export interface PracticeTask {
  kind: TaskKind;
  meaning: SessionMeaning;
  /** Short learner-facing meaning of the exact saved sense (presentation only). */
  gloss: string;
  /** Optional short sentence reinforcing the sense after an answer. */
  example?: string;
  /** Typed tasks: what is shown, the accepted answers, and the answer shown back. */
  prompt?: string;
  accepted?: string[];
  answer?: string;
  /** Choice tasks. */
  options?: string[];
  answerIndex?: number;
}

export interface TaskResult {
  meaningId: string;
  kind: TaskKind;
  correct: boolean;
}

const BLANK = "______";

// --- Sampling strategies --------------------------------------------------------------
// Each strategy only decides WHICH task type a meaning gets. Change them freely after
// testing; `buildTask` below is shared.

function newContextFor(meaning: SessionMeaning): NewContext | undefined {
  return NEW_CONTEXTS[meaning.id];
}

type Pick = { meaning: SessionMeaning; kind: TaskKind };

/**
 * Day 0 (initial retrieval right after the Reading): exactly ONE lightweight task
 * per saved meaning, alternating recognition (word → meaning) and recall
 * (meaning → word). No transfer or writing yet; Day 0 does not try to exhaust a word.
 */
const DAY0_KINDS: TaskKind[] = ["word-to-meaning", "meaning-to-word"];

export function chooseDay0Tasks(meanings: SessionMeaning[]): Pick[] {
  return meanings.map((meaning, index) => ({ meaning, kind: DAY0_KINDS[index % DAY0_KINDS.length] }));
}

export function planPractice(meanings: SessionMeaning[]): PracticeTask[] {
  return chooseDay0Tasks(meanings).map(({ meaning, kind }) => buildTask(kind, meaning, meanings));
}

/**
 * Day 2 (simulated delayed review): harder, and the Reading sentence is never
 * shown before the learner answers. One task per meaning. A meaning with a
 * controlled new-context sentence alternates between transfer (new-context
 * completion) and delayed recall (meaning → word); a meaning without one always
 * gets delayed recall, never a vague context question. Recall comes before transfer.
 */
export function chooseDay2Tasks(meanings: SessionMeaning[]): Pick[] {
  let contextCapable = 0;
  const picks: Pick[] = meanings.map((meaning) => {
    if (!newContextFor(meaning)) return { meaning, kind: "meaning-to-word" };
    const kind: TaskKind = contextCapable % 2 === 0 ? "context" : "meaning-to-word";
    contextCapable += 1;
    return { meaning, kind };
  });
  const rank = (kind: TaskKind) => (kind === "context" ? 1 : 0);
  return picks.map((pick, order) => ({ ...pick, order })).sort((a, b) => rank(a.kind) - rank(b.kind) || a.order - b.order);
}

export function planDay2(meanings: SessionMeaning[]): PracticeTask[] {
  return chooseDay2Tasks(meanings).map(({ meaning, kind }) => buildTask(kind, meaning, meanings));
}

/**
 * Sentence Use tasks for the few meanings that have a controlled example. Kept
 * available for a later, separate experiment; neither Day 0 nor Day 2 includes it.
 */
export function sentenceUseTasks(meanings: SessionMeaning[]): PracticeTask[] {
  return meanings.filter((meaning) => SENTENCE_USE[meaning.id]).map((meaning) => buildTask("sentence-use", meaning, meanings));
}

// --- Task construction ----------------------------------------------------------------

function seedOf(id: string): number {
  return Array.from(id).reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Case, surrounding whitespace and punctuation are ignored; nothing fuzzier. */
export function normalizeAnswer(text: string): string {
  return text.toLowerCase().replace(/[.,;:!?"“”]/g, "").replace(/\s+/g, " ").trim();
}

/** The short gloss without the word itself, so it cannot give the answer away. */
function maskedGloss(meaning: SessionMeaning): string {
  const stem = escapeRegExp(meaning.word.split(" ")[0]);
  return learnerGloss(meaning.id, meaning.definition).replace(new RegExp(`\\b${stem}\\w*`, "gi"), BLANK);
}

function acceptedAnswers(meaning: SessionMeaning, extra: string[] = []): string[] {
  return Array.from(new Set([...extra, meaning.word, clickedForm(meaning)].map(normalizeAnswer).filter(Boolean)));
}

/**
 * Plausible wrong meanings as short glosses, most believable first: other
 * meanings saved in this round (same part of speech first), then this word's own
 * other senses, then the prototype's target words — same part of speech first.
 */
function distractorGlosses(meaning: SessionMeaning, all: SessionMeaning[], correct: string): string[] {
  const samePos = (pos: string) => pos === meaning.partOfSpeech;
  const savedOthers = all.filter((other) => other.id !== meaning.id);
  const candidates = [
    ...savedOthers.filter((other) => samePos(other.partOfSpeech)).map((other) => learnerGloss(other.id, other.definition)),
    ...savedOthers.filter((other) => !samePos(other.partOfSpeech)).map((other) => learnerGloss(other.id, other.definition)),
    ...meaning.otherSenses.filter((sense) => samePos(sense.partOfSpeech)).map((sense) => learnerGloss(sense.id, sense.definition)),
    ...urbanWords.filter((word) => samePos(word.partOfSpeech)).map((word) => learnerGloss(word.id, word.definition)),
    ...meaning.otherSenses.filter((sense) => !samePos(sense.partOfSpeech)).map((sense) => learnerGloss(sense.id, sense.definition)),
    ...urbanWords.filter((word) => !samePos(word.partOfSpeech)).map((word) => learnerGloss(word.id, word.definition)),
  ];
  return candidates.filter((gloss, i) => gloss !== correct && candidates.indexOf(gloss) === i).slice(0, 2);
}

export function buildTask(kind: TaskKind, meaning: SessionMeaning, all: SessionMeaning[]): PracticeTask {
  const gloss = learnerGloss(meaning.id, meaning.definition);
  const common = { meaning, gloss, example: reinforcingExample(meaning.id) };

  if (kind === "sentence-use") {
    return { kind, meaning, gloss, example: SENTENCE_USE[meaning.id]?.example };
  }

  if (kind === "meaning-to-word") {
    return { kind, ...common, prompt: maskedGloss(meaning), accepted: acceptedAnswers(meaning), answer: meaning.word };
  }

  if (kind === "context") {
    const context = newContextFor(meaning);
    if (context) {
      return { kind, ...common, prompt: context.sentence.replace("___", BLANK), accepted: acceptedAnswers(meaning, [context.answer, ...(context.accept ?? [])]), answer: context.answer };
    }
    // No controlled sentence: never improvise one; fall back to typed meaning → word.
    return buildTask("meaning-to-word", meaning, all);
  }

  const wrong = distractorGlosses(meaning, all, gloss);
  const answerIndex = seedOf(meaning.id) % (wrong.length + 1);
  const options = [...wrong];
  options.splice(answerIndex, 0, gloss);
  return { kind, ...common, options, answerIndex };
}

export function isAcceptedAnswer(task: PracticeTask, input: string): boolean {
  return (task.accepted ?? []).includes(normalizeAnswer(input));
}

/** The task's sentence split around its blank, so the answer can be shown in place. */
export function splitAtBlank(task: PracticeTask): { before: string; after: string } {
  const [before, ...rest] = (task.prompt ?? "").split(BLANK);
  return { before, after: rest.join(BLANK) };
}
