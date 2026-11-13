"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, X } from "lucide-react";
import { isAcceptedAnswer, splitAtBlank, type PracticeTask, type TaskResult } from "@/lib/reading/practice";
import { isLearnerSelected, learnerGloss, type SessionMeaning } from "@/lib/reading/session";
import { Choice, HighlightedSentence, LearningShell, MeaningLines, PrimaryButton, PrototypeHeader, type Language } from "./prototype-ui";
import { SourceNote } from "@/components/source-note";

type ShellProps = { language: Language; setLanguage: (l: Language) => void; onBack: () => void };

/** Stage 1 — Understand: each saved meaning with its Reading sentence. No questions yet. */
export function UnderstandStep({ meanings, onDone, ...shell }: ShellProps & { meanings: SessionMeaning[]; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const meaning = meanings[index];
  const last = index + 1 === meanings.length;
  return (
    <LearningShell label="Understand" current={index + 1} total={meanings.length} {...shell} onBack={index === 0 ? shell.onBack : () => setIndex(index - 1)}>
      <div className="mx-auto max-w-2xl">
        <p className="text-metadata font-semibold uppercase tracking-[0.14em] text-primary">{meaning.partOfSpeech}</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">{meaning.word}</h1>
        <div className="mt-5"><MeaningLines definition={meaning.definition} definitionVi={meaning.definitionVi} language={shell.language} size="page" /></div>
        <SourceNote source={meaning.source} className="mt-2" />
        <HighlightedSentence sentence={meaning.sentence} span={meaning.span} className="mt-7 border-l-2 border-primary/40 pl-4 text-body leading-7" />
        {/* A sense the learner picked while Wordly was unsure is theirs to keep, not a claim that Wordly resolved it. */}
        {isLearnerSelected(meaning) && <p className="mt-3 text-metadata text-muted-foreground">You chose this meaning for the sentence.</p>}
        {meaning.usage && <p className="mt-4 text-support text-muted-foreground">Usage: <span className="font-medium text-foreground">{meaning.usage}</span></p>}
        <div className="mt-10 flex justify-end"><PrimaryButton onClick={() => (last ? onDone() : setIndex(index + 1))}>{last ? "Continue" : "Next"} <ArrowRight size={17} /></PrimaryButton></div>
      </div>
    </LearningShell>
  );
}

/** Stage 2 — Practice: one mixed round drawn from the meanings saved in this Reading. */
export function PracticeStep({ tasks, label = "Practice", onDone, ...shell }: ShellProps & { tasks: PracticeTask[]; label?: string; onDone: (results: TaskResult[]) => void }) {
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<TaskResult[]>([]);
  const last = index + 1 === tasks.length;

  const next = (correct: boolean) => {
    const task = tasks[index];
    const updated = [...results, { meaningId: task.meaning.id, kind: task.kind, correct }];
    setResults(updated);
    if (last) onDone(updated);
    else setIndex(index + 1);
  };

  return (
    <LearningShell label={label} current={index + 1} total={tasks.length} {...shell}>
      <TaskView key={index} task={tasks[index]} language={shell.language} last={last} onNext={next} />
    </LearningShell>
  );
}

type Outcome = "correct" | "incorrect" | "revealed";

/** Compact verdict line: an icon and a word, no box. */
function Verdict({ correct, label }: { correct: boolean; label: string }) {
  return <p className={`flex items-center gap-2 text-support font-semibold ${correct ? "text-success" : "text-foreground"}`}>{correct ? <Check size={17} /> : <X size={17} className="text-muted-foreground" />}{label}</p>;
}

function TaskView({ task, language, last, onNext }: { task: PracticeTask; language: Language; last: boolean; onNext: (correct: boolean) => void }) {
  const { meaning } = task;
  const [input, setInput] = useState("");
  const [picked, setPicked] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const answered = outcome !== null || picked !== null;
  const correct = task.kind === "word-to-meaning" ? picked === task.answerIndex : outcome === "correct";
  const wrongLabel = outcome === "revealed" ? "Answer" : "Not quite";
  const vietnamese = language === "VI" && meaning.definitionVi ? <p className="mt-1 text-support text-vi">{meaning.definitionVi}</p> : null;
  const continueButton = <div className="mt-6 flex justify-end"><PrimaryButton onClick={() => onNext(correct)}>{last ? "Finish" : "Next"} <ArrowRight size={17} /></PrimaryButton></div>;

  const check = () => {
    if (!input.trim()) return;
    setOutcome(isAcceptedAnswer(task, input) ? "correct" : "incorrect");
  };

  const answerForm = (
    <form className="mt-6" onSubmit={(event) => { event.preventDefault(); check(); }}>
      <label htmlFor="practice-answer" className="sr-only">Your answer</label>
      <input id="practice-answer" value={input} onChange={(event) => setInput(event.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} className="min-h-12 w-full rounded-lg border border-border-strong bg-surface px-4 text-answer focus-visible:outline-2 focus-visible:outline-primary" />
      <div className="mt-4 flex items-center justify-between gap-4">
        <button type="button" onClick={() => setOutcome("revealed")} className="inline-flex min-h-11 items-center text-control font-medium text-muted-foreground hover:text-foreground">Show answer</button>
        <PrimaryButton type="submit" disabled={!input.trim()}>Check</PrimaryButton>
      </div>
    </form>
  );

  return (
    <div className="mx-auto max-w-2xl">
      {task.kind === "sentence-use" && <>
        <h1 className="text-question font-semibold">Use “{meaning.word}” in your own sentence.</h1>
        <p className="mt-2 text-body text-muted-foreground">{task.gloss}</p>
        {vietnamese}
        {!submitted ? (
          <form className="mt-6" onSubmit={(event) => { event.preventDefault(); if (input.trim()) setSubmitted(true); }}>
            <label htmlFor="practice-answer" className="sr-only">Your sentence</label>
            <input id="practice-answer" value={input} onChange={(event) => setInput(event.target.value)} autoComplete="off" spellCheck={false} className="min-h-12 w-full rounded-lg border border-border-strong bg-surface px-4 text-answer focus-visible:outline-2 focus-visible:outline-primary" />
            {helpOpen && <p className="mt-3 text-support text-muted-foreground"><span className="font-medium text-foreground">Example</span> · {task.example}</p>}
            <div className="mt-4 flex items-center justify-between gap-4">
              <button type="button" onClick={() => setHelpOpen(true)} disabled={helpOpen} className="inline-flex min-h-11 items-center text-control font-medium text-muted-foreground hover:text-foreground disabled:opacity-50">Need help?</button>
              <PrimaryButton type="submit" disabled={!input.trim()}>Continue <ArrowRight size={17} /></PrimaryButton>
            </div>
          </form>
        ) : (
          <div className="mt-6 space-y-5">
            <div><p className="text-metadata font-semibold text-muted-foreground">Your sentence</p><p className="mt-1 text-body leading-7">{input.trim()}</p></div>
            <div><p className="font-semibold">{meaning.word} <span className="font-normal italic text-muted-foreground">· {meaning.partOfSpeech}</span></p><p className="mt-1 text-body text-muted-foreground">{task.gloss}</p></div>
            <div><p className="text-metadata font-semibold text-muted-foreground">Example</p><p className="mt-1 text-body leading-7">{task.example}</p></div>
            {/* The sentence is not evaluated, so it is never counted as right or wrong. */}
            <div className="flex justify-end"><PrimaryButton onClick={() => onNext(true)}>Continue <ArrowRight size={17} /></PrimaryButton></div>
          </div>
        )}
      </>}

      {task.kind === "word-to-meaning" && <>
        <h1 className="text-4xl font-semibold tracking-tight">{meaning.word}</h1>
        {/* "Here" says Wordly knows the contextual meaning; for the learner's own pick the question is about what they saved. */}
        <p className="mt-2 text-question text-muted-foreground">{isLearnerSelected(meaning) ? "Which meaning did you save?" : "What does it mean here?"}</p>
        {picked === null ? (
          <div className="mt-6 grid gap-3">
            {task.options?.map((option, optionIndex) => <Choice key={option} text={option} state="idle" onClick={() => setPicked(optionIndex)} />)}
          </div>
        ) : (
          <div className="mt-6">
            <Verdict correct={correct} label={correct ? "Correct" : "Not quite"} />
            <p className="mt-3 flex items-start gap-2 text-xl leading-8"><Check size={20} className="mt-1.5 shrink-0 text-success" />{task.gloss}</p>
            {vietnamese}
            {task.example && <p className="mt-3 text-support italic text-muted-foreground">{task.example}</p>}
            {continueButton}
          </div>
        )}
      </>}

      {task.kind === "meaning-to-word" && <>
        <h1 className="text-question font-semibold">Which word means:</h1>
        <p className="mt-4 text-xl leading-8">“{task.prompt}”</p>
        {language === "VI" && meaning.definitionVi && outcome === null && <p className="mt-2 text-support text-vi">{meaning.definitionVi}</p>}
        {outcome === null ? answerForm : (
          <div className="mt-6">
            <Verdict correct={correct} label={correct ? "Correct" : wrongLabel} />
            <p className="mt-2 text-2xl font-semibold">{task.answer}</p>
            <p className="mt-1 text-body text-muted-foreground">{task.gloss}</p>
            {task.example && <p className="mt-3 text-support italic text-muted-foreground">{task.example}</p>}
            {continueButton}
          </div>
        )}
      </>}

      {task.kind === "context" && <>
        {outcome === null ? <p className="text-xl leading-9">{task.prompt}</p> : (
          <p className="text-xl leading-9">{splitAtBlank(task).before}<strong className="font-semibold">{task.answer}</strong>{splitAtBlank(task).after}</p>
        )}
        {outcome === null ? answerForm : (
          <div className="mt-6">
            <Verdict correct={correct} label={`${correct ? "Correct" : wrongLabel} — ${task.answer}`} />
            <p className="mt-3 text-support text-muted-foreground">Meaning:</p>
            <p className="text-body leading-7">{task.gloss}</p>
            {vietnamese}
            {continueButton}
          </div>
        )}
      </>}
    </div>
  );
}

/** Reading finished with nothing saved: a neutral exit, no vocabulary flow. */
export function ReadingFinished({ language, setLanguage, onReadAgain }: { language: Language; setLanguage: (l: Language) => void; onReadAgain: () => void }) {
  return (
    <div className="min-h-screen bg-background">
      <PrototypeHeader language={language} setLanguage={setLanguage} />
      <main className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Reading finished</h1>
        <p className="mt-3 text-body text-muted-foreground">You didn’t save any meanings from this reading.</p>
        <div className="mt-8"><button onClick={onReadAgain} className="inline-flex min-h-11 items-center justify-center rounded-md border border-border px-5 text-control font-semibold hover:bg-surface-subtle">Read again</button></div>
      </main>
    </div>
  );
}

/** End of Day 0: what was practiced and what was missed, with no score and no claim about retention. */
export function PracticeComplete({ meanings, results, eyebrow, language, setLanguage, onBackToReading, onStartDay2 }: { meanings: SessionMeaning[]; results: TaskResult[]; eyebrow?: string; language: Language; setLanguage: (l: Language) => void; onBackToReading: () => void; onStartDay2?: () => void }) {
  const missed = new Set(results.filter((result) => !result.correct).map((result) => result.meaningId));
  return (
    <div className="min-h-screen bg-background">
      <PrototypeHeader language={language} setLanguage={setLanguage} />
      <main className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        {eyebrow && <p className="text-metadata font-semibold uppercase tracking-[0.14em] text-primary">{eyebrow}</p>}
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Practice complete</h1>
        <p className="mt-3 text-body text-muted-foreground">{meanings.length === 1 ? "The meaning you practiced from this reading:" : "The meanings you practiced from this reading:"}</p>
        <ul className="mt-6 divide-y divide-border rounded-xl border border-border bg-surface">
          {meanings.map((meaning) => (
            <li key={meaning.id} className="px-5 py-4">
              <p className="font-semibold">{meaning.word} <span className="font-normal italic text-muted-foreground">{meaning.partOfSpeech}</span>{missed.has(meaning.id) && <span className="ml-2 text-metadata font-normal text-muted-foreground">· missed this time</span>}</p>
              <p className={`mt-1 text-support ${language === "VI" && meaning.definitionVi ? "text-vi" : "text-muted-foreground"}`}>{language === "VI" && meaning.definitionVi ? meaning.definitionVi : learnerGloss(meaning.id, meaning.definition, meaning)}</p>
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href="/my-words" className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-5 text-control font-semibold text-white hover:opacity-90">Open My Words</Link>
          <button onClick={onBackToReading} className="inline-flex min-h-11 items-center justify-center rounded-md border border-border px-5 text-control font-semibold hover:bg-surface-subtle">Start a new reading session</button>
        </div>
        {onStartDay2 && (
          <div className="mt-10 border-t border-border pt-5">
            <p className="text-metadata text-muted-foreground">Experiment · simulates a review two days later, using the same saved meanings.</p>
            <button onClick={onStartDay2} className="mt-3 inline-flex min-h-11 items-center justify-center rounded-md border border-border px-5 text-control font-semibold hover:bg-surface-subtle">Start Day 2 Review</button>
          </div>
        )}
      </main>
    </div>
  );
}
