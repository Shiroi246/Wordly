import { useState } from "react";
import { LanguageMode, SavedWordItem } from "@/types/dictionary";
import {
  getContextAnswer,
  getMeaningChoices,
  getMeaningContext,
  PracticeOutcome,
} from "@/data/practice-session";
import { ExerciseFeedback } from "@/components/practice/exercise-feedback";
import { isLearnerSelected, learnerGloss } from "@/lib/reading/session";
interface ChooseMeaningExerciseProps {
  item: SavedWordItem;
  savedMeanings: SavedWordItem[];
  wordingIndex: number;
  language: LanguageMode;
  onComplete: (outcome: PracticeOutcome) => void;
}

export function ChooseMeaningExercise({
  item,
  savedMeanings,
  wordingIndex,
  language,
  onComplete,
}: ChooseMeaningExerciseProps) {
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<PracticeOutcome | null>(null);
  const context = getMeaningContext(item);
  const [choices] = useState(() =>
    getMeaningChoices(item, savedMeanings, wordingIndex)
  );

  const handleCheck = () => {
    if (!selectedChoice) return;
    const selected = choices.find((choice) => choice.id === selectedChoice);
    if (selected) setOutcome(selected.isCorrect ? "correct" : "incorrect");
  };

  return (
    <section className="space-y-9">
      <div className="space-y-2">
        <h1 className="text-learning-target font-semibold tracking-tight text-foreground">
          {item.word}
        </h1>
        <p className="text-metadata italic text-muted-foreground">
          {item.partOfSpeech}
        </p>
      </div>

      {outcome ? (
        <div className="space-y-6">
          {context && (
            <div className="space-y-3">
              <blockquote className="border-l-2 border-border-strong pl-4 text-body italic leading-relaxed text-foreground">
                {context}
              </blockquote>
              {language === "VI" && item.exampleVi && (
                <p
                  lang="vi"
                  className="text-support leading-relaxed text-vi"
                >
                  {item.exampleVi}
                </p>
              )}
            </div>
          )}
          <ExerciseFeedback outcome={outcome}>
            <div className="space-y-3">
              {choices.map((choice) => {
                const isSelected = selectedChoice === choice.id;
                const isCorrect = choice.isCorrect;
                const stateClass = isCorrect
                  ? "border-success/60 bg-success-subtle"
                  : isSelected
                    ? "border-danger/60 bg-danger-subtle"
                    : "border-border";

                return (
                  <div
                    key={choice.id}
                    className={`rounded-lg border bg-surface-control px-4 py-3.5 text-answer leading-relaxed sm:px-5 sm:py-4 ${stateClass}`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-metadata font-semibold ${
                          isCorrect
                            ? "border-success bg-success text-white"
                            : isSelected
                              ? "border-danger bg-danger text-white"
                              : "border-border-strong"
                        }`}
                      >
                        {isCorrect ? "✓" : isSelected ? "×" : null}
                      </span>
                      <span className="sr-only">
                        {isCorrect
                          ? isSelected
                            ? "Your answer, correct."
                            : "Correct answer."
                          : isSelected
                            ? "Your answer, incorrect."
                            : ""}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p>{learnerGloss(choice.id, choice.definition, { source: choice.senseSource })}</p>
                        {isCorrect &&
                          outcome === "incorrect" &&
                          language === "VI" &&
                          item.definitionVi && (
                            <p
                              lang="vi"
                              className="mt-2 text-support leading-relaxed text-vi"
                            >
                              {item.definitionVi}
                            </p>
                          )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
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
        <div className="space-y-6">
          <div className="space-y-3">
            {context && (
              <blockquote className="border-l-2 border-border-strong pl-4 text-body italic leading-relaxed text-foreground">
                {context}
              </blockquote>
            )}
            <h2
              id="practice-prompt"
              className="text-question font-semibold text-foreground"
            >
              {context
                ? (isLearnerSelected(item) ? `Which meaning did you save for “${getContextAnswer(item) ?? item.word}” in this sentence?` : `Which meaning does “${getContextAnswer(item) ?? item.word}” have in this sentence?`)
                : `Which of these is the saved meaning of “${item.word}”?`}
            </h2>
            {context && language === "VI" && item.exampleVi && (
              <p
                lang="vi"
                className="text-support leading-relaxed text-vi"
              >
                {item.exampleVi}
              </p>
            )}
          </div>
          <fieldset className="space-y-3">
            <legend className="sr-only">Choose the saved meaning</legend>
            {choices.map((choice) => (
              <label
                key={choice.id}
                className={`flex min-h-16 cursor-pointer items-start gap-4 rounded-lg border px-4 py-4 text-lg leading-relaxed transition-colors sm:px-5 ${
                  selectedChoice === choice.id
                    ? "border-primary bg-primary-subtle"
                    : "border-border bg-surface-control hover:border-border-strong hover:bg-surface-subtle"
                } text-answer`}
              >
                <input
                  type="radio"
                  name={`saved-meaning-${item.id}`}
                  value={choice.id}
                  checked={selectedChoice === choice.id}
                  onChange={() => setSelectedChoice(choice.id)}
                  className="mt-1 h-5 w-5 shrink-0 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                />
                <span className="min-w-0">{learnerGloss(choice.id, choice.definition, { source: choice.senseSource })}</span>
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            onClick={handleCheck}
            disabled={!selectedChoice}
            className="inline-flex min-h-12 items-center rounded-md bg-primary px-6 text-control font-semibold text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
          >
            Check
          </button>
        </div>
      )}
    </section>
  );
}
