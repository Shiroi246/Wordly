"use client";

import { useState } from "react";
import { LanguageMode, SavedWordItem } from "@/types/dictionary";
import { SourceNote } from "@/components/source-note";
import { isLearnerSelected } from "@/lib/reading/session";
import { getBlankedExample, getContextAnswer, getMeaningContext } from "@/data/practice-session";
interface ExplainMeaningExerciseProps {
  item: SavedWordItem;
  language: LanguageMode;
  onComplete: (outcome: "self-confirmed" | "revealed") => void;
}

export function ExplainMeaningExercise({
  item,
  language,
  onComplete,
}: ExplainMeaningExerciseProps) {
  const [response, setResponse] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const trimmed = response.trim();
  const context = getMeaningContext(item);

  if (!submitted) {
    return (
      <section className="space-y-6">
        <div className="space-y-2">
          <h1 className="text-learning-target font-semibold tracking-tight text-foreground">
            {item.word}
          </h1>
          <p className="text-metadata italic text-muted-foreground">
            {item.partOfSpeech}
          </p>
        </div>
        {context && (
          <blockquote className="border-l-2 border-border-strong pl-4 text-body italic leading-relaxed text-foreground">
            {context}
          </blockquote>
        )}
        <h2 id="practice-prompt" className="text-question font-semibold text-foreground">
          {context
            ? (isLearnerSelected(item) ? `What did you take “${getContextAnswer(item) ?? item.word}” to mean in this sentence? Explain it in your own words.` : `What does “${getContextAnswer(item) ?? item.word}” mean in this sentence? Explain it in your own words.`)
            : "Explain this meaning in your own words."}
        </h2>
        {context && language === "VI" && item.exampleVi && (
          <p
            lang="vi"
            className="text-support leading-relaxed text-vi"
          >
            {item.exampleVi}
          </p>
        )}
        <textarea
          aria-labelledby="practice-prompt"
          value={response}
          onChange={(e) => setResponse(e.target.value)}
          className="min-h-32 w-full rounded-lg border border-border bg-surface-control px-4 py-3 text-body leading-relaxed text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          placeholder=""
        />
        <button
          type="button"
          onClick={() => setSubmitted(true)}
          disabled={!trimmed}
          className="inline-flex min-h-12 items-center rounded-md bg-primary px-6 text-control font-semibold text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Submit
        </button>
      </section>
    );
  }

  const example = getBlankedExample(item);

  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-learning-target font-semibold tracking-tight text-foreground">
          {item.word}
        </h1>
        <p className="text-metadata italic text-muted-foreground">
          {item.partOfSpeech}
        </p>
      </div>
      <div className="space-y-5 rounded-xl border border-border bg-surface px-5 py-5 sm:px-7 sm:py-6">
        <div className="space-y-4">
          <div>
            <p className="text-support font-medium text-muted-foreground">
              You wrote
            </p>
            <p className="text-body leading-relaxed text-foreground">
              {response}
            </p>
          </div>
          <div>
            <p className="text-support font-medium text-muted-foreground">
              Saved meaning
            </p>
            <p className="text-body leading-relaxed text-foreground">
              {item.definition}
            </p>
            <SourceNote source={item.source} />
            {language === "VI" && item.definitionVi && (
              <p
                lang="vi"
                className="text-support leading-relaxed text-vi"
              >
                {item.definitionVi}
              </p>
            )}
          </div>
          {example && (
            <div>
              <p className="text-support font-medium text-muted-foreground">
                Example
              </p>
              <p className="text-body leading-relaxed text-foreground">
                {example.replace("______", getContextAnswer(item) ?? item.word)}
              </p>
            </div>
          )}
        </div>
      </div>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => onComplete("self-confirmed")}
          className="inline-flex min-h-12 items-center rounded-md bg-primary px-6 text-control font-semibold text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          Got it
        </button>
        <button
          type="button"
          onClick={() => onComplete("revealed")}
          className="inline-flex min-h-12 items-center rounded-md border border-border px-6 text-control font-medium text-foreground transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          Try again later
        </button>
      </div>
    </section>
  );
}
