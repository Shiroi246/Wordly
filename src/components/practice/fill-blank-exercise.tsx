import { FormEvent, useState } from "react";
import { LanguageMode, SavedWordItem } from "@/types/dictionary";
import {
  getBlankedExample,
  getContextAnswer,
  getContextAnswers,
  normalizeAnswer,
  PracticeOutcome,
} from "@/data/practice-session";
import {
  ExerciseFeedback,
  SavedMeaningContext,
} from "@/components/practice/exercise-feedback";

interface FillBlankExerciseProps {
  item: SavedWordItem;
  language: LanguageMode;
  onComplete: (outcome: PracticeOutcome) => void;
}

export function FillBlankExercise({
  item,
  language,
  onComplete,
}: FillBlankExerciseProps) {
  const [answer, setAnswer] = useState("");
  const [outcome, setOutcome] = useState<PracticeOutcome | null>(null);
  const sentence = getBlankedExample(item);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!answer.trim()) return;
    setOutcome(
      getContextAnswers(item).includes(normalizeAnswer(answer))
        ? "correct"
        : "incorrect"
    );
  };

  const handleReveal = () => setOutcome("revealed");

  if (!sentence) return null;

  return (
    <section className="space-y-7">
      {outcome ? (
        <div className="space-y-6">
          <ExerciseFeedback outcome={outcome}>
            {outcome === "incorrect" && (
              <p className="break-words text-answer text-foreground">
                <span className="text-muted-foreground">{answer}</span>
                <span className="mx-2 text-muted-foreground" aria-hidden="true">
                  →
                </span>
                <strong className="font-semibold">{getContextAnswer(item) ?? item.word}</strong>
              </p>
            )}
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
          <div className="space-y-4">
            <h1
              id="practice-prompt"
              className="text-question font-semibold text-foreground"
            >
              Complete the sentence
            </h1>
            <p className="text-answer leading-relaxed text-foreground">{sentence}</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <label htmlFor="fill-blank-answer" className="sr-only">
              Type the word
            </label>
            <input
              id="fill-blank-answer"
              type="text"
              autoComplete="off"
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              placeholder="Type a word"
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
                className="inline-flex min-h-12 items-center rounded-md px-4 text-control font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 motion-reduce:transition-none"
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
