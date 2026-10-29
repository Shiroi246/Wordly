import { ReactNode } from "react";
import {
  getBlankedExample,
  getMeaningContext,
  PracticeOutcome,
} from "@/data/practice-session";
import { LanguageMode, SavedWordItem } from "@/types/dictionary";

interface ExerciseFeedbackProps {
  outcome: PracticeOutcome;
  result?: string;
  children: ReactNode;
}

interface SavedMeaningContextProps {
  item: SavedWordItem;
  language: LanguageMode;
  detail?: "full" | "example";
}

export function SavedMeaningContext({
  item,
  language,
  detail = "full",
}: SavedMeaningContextProps) {
  const blankedExample = getBlankedExample(item);
  const escapedWord = item.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const exampleParts =
    getMeaningContext(item)?.split(new RegExp(`(${escapedWord})`, "i")) ?? [];

  return (
    <div className="space-y-2.5">
      {blankedExample && (
        <p className="text-answer leading-relaxed text-foreground">
          {exampleParts.map((part, index) =>
            index % 2 === 1 ? (
              <strong key={`${part}-${index}`} className="font-semibold">
                {part}
              </strong>
            ) : (
              part
            )
          )}
        </p>
      )}
      {detail === "example" ? (
        language === "VI" && item.exampleVi?.trim() ? (
          <p
            lang="vi"
            className="text-support leading-relaxed text-muted-foreground"
          >
            {item.exampleVi}
          </p>
        ) : null
      ) : (
        <>
          <p className="text-support font-medium text-muted-foreground">
            <span className="text-body font-semibold text-foreground">
              {item.word}
            </span>
            <span className="mx-1" aria-hidden="true">
              ·
            </span>
            <span className="italic">{item.partOfSpeech}</span>
          </p>
          <p className="text-body leading-relaxed text-foreground">
            {item.definition}
          </p>
          {language === "VI" && item.definitionVi && (
            <p
              lang="vi"
              className="text-support leading-relaxed text-muted-foreground"
            >
              {item.definitionVi}
            </p>
          )}
          {language === "VI" && item.exampleVi?.trim() && blankedExample && (
            <p
              lang="vi"
              className="text-support leading-relaxed text-muted-foreground"
            >
              {item.exampleVi}
            </p>
          )}
        </>
      )}
    </div>
  );
}

export function ExerciseFeedback({
  outcome,
  result,
  children,
}: ExerciseFeedbackProps) {
  const defaultResult =
    outcome === "correct"
      ? "Correct"
      : outcome === "incorrect"
        ? "Not quite"
        : "Answer shown";
  const isAlmost = result?.startsWith("Almost") ?? false;
  const resultColor =
    outcome === "correct"
      ? "text-success"
      : outcome === "revealed" || isAlmost
        ? "text-warning"
        : "text-danger";
  const resultIcon =
    outcome === "correct"
      ? "✓"
      : outcome === "revealed" || isAlmost
        ? "!"
        : "×";

  return (
    <div
      className={`practice-state-enter space-y-5 rounded-xl border px-5 py-5 sm:px-7 sm:py-6 ${
        outcome === "correct"
          ? "border-success/20 bg-surface"
          : outcome === "revealed"
            ? "border-warning/20 bg-surface"
            : isAlmost
              ? "border-warning/20 bg-surface"
              : "border-danger/20 bg-surface"
      }`}
      role="status"
      aria-live="polite"
    >
      <p
        className={`flex items-center gap-2 text-question font-semibold ${resultColor}`}
      >
        <span aria-hidden="true">{resultIcon}</span>
        {result ?? defaultResult}
      </p>
      {children}
    </div>
  );
}
