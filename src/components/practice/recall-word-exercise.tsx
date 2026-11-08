import { FormEvent, useState } from "react";
import { LanguageMode, SavedWordItem } from "@/types/dictionary";
import { SourceNote } from "@/components/source-note";
import {
  getSpellingDifference,
  isCloseSpellingAttempt,
  normalizeAnswer,
  PracticeOutcome,
} from "@/data/practice-session";
import {
  ExerciseFeedback,
  SavedMeaningContext,
} from "@/components/practice/exercise-feedback";
interface RecallWordExerciseProps {
  item: SavedWordItem;
  language: LanguageMode;
  onComplete: (outcome: PracticeOutcome) => void;
}

function SpellingComparison({
  answer,
  target,
}: {
  answer: string;
  target: string;
}) {
  const difference = getSpellingDifference(answer, target);

  return (
    <p className="break-words text-answer text-foreground">
      <span className="text-muted-foreground">
        {difference.answer[0]}
        <strong className="rounded-sm bg-warning-subtle px-0.5 font-medium text-warning">
          {difference.answer[1]}
        </strong>
        {difference.answer[2]}
      </span>
      <span className="mx-2 text-muted-foreground" aria-hidden="true">
        →
      </span>
      <strong className="font-semibold">
        {difference.target[0]}
        <span className="rounded-sm bg-success-subtle px-0.5 text-success">
          {difference.target[1]}
        </span>
        {difference.target[2]}
      </strong>
    </p>
  );
}

export function RecallWordExercise({
  item,
  language,
  onComplete,
}: RecallWordExerciseProps) {
  const [answer, setAnswer] = useState("");
  const [outcome, setOutcome] = useState<PracticeOutcome | null>(null);
  const closeSpelling =
    outcome === "incorrect" && isCloseSpellingAttempt(answer, item.word);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!answer.trim()) return;
    setOutcome(
      normalizeAnswer(answer) === normalizeAnswer(item.word)
        ? "correct"
        : "incorrect"
    );
  };

  const handleReveal = () => setOutcome("revealed");

  return (
    <section className="space-y-7">
      {outcome ? (
        <div className="space-y-6">
          <ExerciseFeedback
            outcome={outcome}
            result={
              closeSpelling ? "Almost — check the spelling" : undefined
            }
          >
            {outcome === "incorrect" ? (
              closeSpelling ? (
                <SpellingComparison answer={answer} target={item.word} />
              ) : (
                  <p className="break-words text-answer text-foreground">
                  <span className="text-muted-foreground">{answer}</span>
                  <span
                    className="mx-2 text-muted-foreground"
                    aria-hidden="true"
                  >
                    →
                  </span>
                  <strong className="font-semibold">{item.word}</strong>
                </p>
              )
            ) : null}
            {outcome === "correct" ? (
              <SavedMeaningContext
                item={item}
                language={language}
                detail="example"
              />
            ) : (
              <SavedMeaningContext item={item} language={language} />
            )}
          </ExerciseFeedback>
          <button
            type="button"
            onClick={() => onComplete(outcome)}
            className="inline-flex min-h-12 items-center rounded-md bg-primary px-6 text-control font-semibold text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 motion-reduce:transition-none"
          >
            Continue
          </button>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            <p className="text-body leading-relaxed text-foreground">
              {item.definition}
            </p>
            <SourceNote source={item.source} />
            {language === "VI" && item.definitionVi && (
              <p lang="vi" className="text-support leading-relaxed text-vi">
                {item.definitionVi}
              </p>
            )}
            <h1
              id="practice-prompt"
              className="pt-3 text-question font-semibold text-foreground"
            >
              Which word was this?
            </h1>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <label htmlFor="recall-word-answer" className="sr-only">
              Type the word
            </label>
            <input
              id="recall-word-answer"
              type="text"
              autoComplete="off"
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              placeholder="Type the word"
              className="min-h-14 w-full rounded-lg border border-border bg-surface-control px-4 py-3 text-body text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={!answer.trim()}
                className="inline-flex min-h-12 items-center rounded-md bg-primary px-6 text-control font-semibold text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
              >
                Check
              </button>
              <button
                type="button"
                onClick={handleReveal}
                className="inline-flex min-h-12 items-center rounded-md px-4 text-control font-medium text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 motion-reduce:transition-none"
              >
                Show answer
              </button>
            </div>
          </form>
        </>
      )}
    </section>
  );
}
