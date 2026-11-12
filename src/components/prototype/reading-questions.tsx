"use client";

import type { KeyboardEvent } from "react";
import Link from "next/link";
import { ArrowRight, Check, X } from "lucide-react";
import {
  correctAnswerText,
  isChoiceQuestion,
  type ChoiceQuestion,
  type QuestionProgress,
  type QuestionSetState,
  type ReadingQuestion,
  type TextQuestion,
} from "@/lib/reading/questions";
import { PrimaryButton } from "./prototype-ui";

const SECONDARY_BUTTON = "inline-flex min-h-11 items-center justify-center rounded-md border border-border px-4 text-control font-semibold hover:bg-surface-subtle";
const TEXT_BUTTON = "inline-flex min-h-11 items-center text-control font-medium text-primary hover:underline";

type PanelProps = {
  questions: readonly ReadingQuestion[];
  state: QuestionSetState;
  /** Vietnamese support for the questions, options and explanations. Support only: it never changes a question. */
  vi: boolean;
  onToggleVi: () => void;
  onAnswer: (id: string, answer: string) => void;
  onCheck: () => void;
  canCheck: boolean;
  hasChecked: boolean;
  resolved: boolean;
  needAnotherLook: number;
  /** The question whose evidence the learner is reviewing in the reading, if any. */
  reviewingId: string | null;
  onReview: (id: string) => void;
  savedCount: number;
  onPractice: () => void;
};

/**
 * "Check your understanding". All questions are on screen together and can be answered in any order. Nothing is
 * graded while answering. After "Check answers" a question is marked correct, or asks the learner to take another
 * look at the reading WITHOUT revealing the answer. The correct answer and a one-line explanation appear only for a
 * question that is still wrong after a meaningful retry. Wordly never says which word the learner missed.
 */
export function QuestionsPanel({ questions, state, vi, onToggleVi, onAnswer, onCheck, canCheck, hasChecked, resolved, needAnotherLook, reviewingId, onReview, savedCount, onPractice }: PanelProps) {
  return (
    <section aria-label="Check your understanding" className="rounded-xl border border-border bg-surface p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">Check your understanding</h2>
        <button type="button" onClick={onToggleVi} aria-pressed={vi} className={`inline-flex min-h-9 shrink-0 items-center rounded-md border px-3 text-control font-medium ${vi ? "border-primary bg-primary-subtle text-primary" : "border-border text-muted-foreground hover:bg-surface-subtle"}`}>Tiếng Việt</button>
      </div>
      <p className="mt-2 text-support text-muted-foreground">Answer in any order. You can reread the passage and check words while you answer.</p>
      <ol className="mt-4">
        {questions.map((question, index) => (
          <QuestionCard key={question.id} question={question} number={index + 1} progress={state[question.id]} vi={vi} reviewing={reviewingId === question.id} onAnswer={(answer) => onAnswer(question.id, answer)} onReview={() => onReview(question.id)} />
        ))}
      </ol>
      {resolved ? (
        <div className="mt-2 rounded-lg bg-primary-subtle p-4" data-questions-complete>
          <h3 className="text-lg font-semibold">Reading complete</h3>
          <p className="mt-2 text-support text-muted-foreground">{needAnotherLook === 0 ? "No question needed another look." : `${needAnotherLook} ${needAnotherLook === 1 ? "question" : "questions"} needed another look.`}</p>
          <p className="mt-1 text-support text-muted-foreground">{savedCount} {savedCount === 1 ? "meaning" : "meanings"} saved from this reading.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {savedCount > 0 && <PrimaryButton onClick={onPractice}>Practice {savedCount} {savedCount === 1 ? "meaning" : "meanings"} <ArrowRight size={17} /></PrimaryButton>}
            <Link href="/reading" className={savedCount > 0 ? TEXT_BUTTON : SECONDARY_BUTTON}>Back to Reading library</Link>
          </div>
        </div>
      ) : (
        <div className="mt-2 border-t border-border pt-5">
          <div className="flex flex-wrap items-center gap-3">
            <PrimaryButton onClick={onCheck} disabled={!canCheck}>{hasChecked ? "Check again" : "Check answers"}</PrimaryButton>
          </div>
          {hasChecked && !canCheck && <p className="mt-3 text-support text-muted-foreground">Review a question in the reading or change an answer, then check again.</p>}
        </div>
      )}
    </section>
  );
}

function QuestionCard({ question, number, progress, vi, reviewing, onAnswer, onReview }: { question: ReadingQuestion; number: number; progress: QuestionProgress; vi: boolean; reviewing: boolean; onAnswer: (answer: string) => void; onReview: () => void }) {
  const { status } = progress;
  const locked = status === "correct" || status === "revealed";
  const promptId = `${question.id}-prompt`;
  return (
    <li id={`question-${question.id}`} data-question-id={question.id} data-status={status} className={`scroll-mt-36 border-t border-border py-5 first:border-t-0 first:pt-2 lg:scroll-mt-6 ${reviewing ? "-mx-3 rounded-lg bg-surface-subtle px-3" : ""}`}>
      <p className="text-metadata font-semibold text-muted-foreground">Question {number}</p>
      <p id={promptId} className="mt-1 text-support font-medium leading-6">{question.prompt}</p>
      {vi && <p lang="vi" className="mt-1 text-support text-vi">{question.promptVi}</p>}
      {question.instruction && <p className="mt-1 text-metadata text-muted-foreground">{question.instruction}{vi && question.instructionVi ? <span lang="vi" className="block text-vi">{question.instructionVi}</span> : null}</p>}
      {isChoiceQuestion(question)
        ? <ChoiceInput question={question} promptId={promptId} progress={progress} locked={locked} vi={vi} onAnswer={onAnswer} />
        : <TextInput question={question} promptId={promptId} progress={progress} locked={locked} vi={vi} onAnswer={onAnswer} />}
      <Feedback question={question} status={status} vi={vi} onReview={onReview} />
    </li>
  );
}

/** One primitive for True / False / Not Given and multiple choice. */
function ChoiceInput({ question, promptId, progress, locked, vi, onAnswer }: { question: ChoiceQuestion; promptId: string; progress: QuestionProgress; locked: boolean; vi: boolean; onAnswer: (answer: string) => void }) {
  const lettered = question.type === "multiple-choice";
  const revealed = progress.status === "revealed";
  const confirmed = progress.status === "correct";
  // One tab stop for the group (roving tabindex): the selected option, or the first one while nothing is selected.
  const tabStop = Math.max(0, question.options.findIndex((option) => option.id === progress.answer));
  // Arrow keys move through the options and select, as for a native radio group. Space (or Enter) selects the focused one.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 0;
    if (!step || locked) return;
    const radios = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
    const from = radios.indexOf(document.activeElement as HTMLButtonElement);
    if (from < 0) return;
    event.preventDefault();
    const nextIndex = (from + step + radios.length) % radios.length;
    radios[nextIndex].focus();
    onAnswer(question.options[nextIndex].id);
  };
  return (
    <div role="radiogroup" aria-labelledby={promptId} onKeyDown={onKeyDown} className="mt-3 grid gap-2">
      {question.options.map((option, index) => {
        const selected = progress.answer === option.id;
        // neutral = selected, not graded. green = confirmed correct. red = confirmed wrong, only once the answer is
        // revealed. Each graded state also carries words and an icon, so none depends on colour alone.
        const shownCorrect = (confirmed && selected) || (revealed && option.id === question.answer);
        const shownMine = revealed && selected && !shownCorrect;
        const style = shownCorrect ? "border-success bg-success-subtle" : shownMine ? "border-danger bg-danger-subtle" : selected ? "border-foreground bg-surface-subtle ring-1 ring-foreground" : "border-border bg-surface hover:border-border-strong";
        return (
          <button key={option.id} type="button" role="radio" aria-checked={selected} tabIndex={index === tabStop ? 0 : -1} disabled={locked} onClick={() => onAnswer(option.id)} className={`flex min-h-11 items-start gap-3 rounded-lg border px-3 py-2.5 text-left text-support disabled:cursor-default ${style}`}>
            {lettered && <span className="mt-0.5 w-4 shrink-0 text-metadata font-semibold text-muted-foreground">{String.fromCharCode(65 + index)}</span>}
            <span>
              <span className="block">{option.text}</span>
              {vi && <span lang="vi" className="block text-vi">{option.textVi}</span>}
              {shownCorrect && <span className="mt-1 flex items-center gap-1.5 text-metadata font-semibold text-success"><Check size={14} aria-hidden="true" /> Correct answer{vi && <span lang="vi" className="font-medium"> · Đáp án đúng</span>}</span>}
              {shownMine && <span className="mt-1 flex items-center gap-1.5 text-metadata font-semibold text-danger"><X size={14} aria-hidden="true" /> Your answer{vi && <span lang="vi" className="font-medium"> · Câu bạn chọn</span>}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** The one primitive for sentence completion. */
function TextInput({ question, promptId, progress, locked, vi, onAnswer }: { question: TextQuestion; promptId: string; progress: QuestionProgress; locked: boolean; vi: boolean; onAnswer: (answer: string) => void }) {
  // The same result semantics as the options: neutral until graded, green = confirmed correct, red = confirmed wrong
  // and only once the answer has been revealed (an empty answer has nothing to mark).
  const confirmedCorrect = progress.status === "correct";
  const confirmedWrong = progress.status === "revealed" && progress.answer.trim() !== "";
  const tone = confirmedCorrect ? "border-success bg-success-subtle" : confirmedWrong ? "border-danger bg-danger-subtle" : "border-border bg-background read-only:bg-surface-subtle";
  return (
    <>
    <input type="text" value={progress.answer} readOnly={locked} onChange={(event) => onAnswer(event.target.value)} aria-labelledby={promptId} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="Your answer" className={`mt-3 min-h-11 w-full rounded-lg border px-3 text-base lg:text-support focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${tone}`} />
    {confirmedWrong && <p className="mt-1 flex items-center gap-1.5 text-metadata font-semibold text-danger"><X size={14} aria-hidden="true" /> Your answer{vi && <span lang="vi" className="font-medium"> · Câu bạn chọn</span>}</p>}
    </>
  );
}

function Feedback({ question, status, vi, onReview }: { question: ReadingQuestion; status: QuestionProgress["status"]; vi: boolean; onReview: () => void }) {
  if (status === "open") return null;
  if (status === "review") {
    return (
      <div className="mt-3 rounded-lg border border-warning/40 bg-warning-subtle p-3" role="status">
        <p className="text-support font-semibold text-warning">Take another look{vi && <span lang="vi" className="font-medium"> · Xem lại một lần nữa</span>}</p>
        <p className="mt-1 text-support">Review the relevant part of the reading, then try again.</p>
        {vi && <p lang="vi" className="mt-1 text-support text-vi">Hãy xem lại phần liên quan trong bài đọc, rồi thử lại.</p>}
        <button type="button" data-review-control onClick={onReview} className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-md border border-warning bg-surface px-4 text-control font-semibold hover:bg-surface-subtle">Review in reading <ArrowRight size={16} aria-hidden="true" /></button>
      </div>
    );
  }
  if (status === "correct") {
    return (
      <div className="mt-3 flex flex-wrap items-center gap-x-4" role="status">
        {!isChoiceQuestion(question) && <p className="flex items-center gap-2 text-support font-semibold text-success"><Check size={17} aria-hidden="true" /> Correct</p>}
        <button type="button" data-review-control onClick={onReview} className={TEXT_BUTTON}>See it in the reading</button>
      </div>
    );
  }
  return (
    <div className="mt-3" role="status">
      {/* A choice question already shows its correct option above; only a typed answer needs the answer restated. */}
      {!isChoiceQuestion(question) && <p className="text-support"><span className="font-semibold">Answer:</span> {correctAnswerText(question)}</p>}
      <div className="mt-2 rounded-lg bg-surface-subtle p-3">
        <p className="text-support font-semibold">Why?{vi && <span lang="vi" className="font-medium"> · Vì sao?</span>}</p>
        <p className="mt-1 text-support leading-6">{question.explanation}</p>
        {vi && <p lang="vi" className="mt-1 text-support leading-6 text-vi">{question.explanationVi}</p>}
      </div>
      <button type="button" data-review-control onClick={onReview} className={`${TEXT_BUTTON} mt-1`}>See it in the reading</button>
    </div>
  );
}

export { SECONDARY_BUTTON };
