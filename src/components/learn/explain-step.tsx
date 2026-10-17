"use client";

import { useState } from "react";
import { ArrowRight, HelpCircle } from "lucide-react";
import { SavedWordItem, LanguageMode } from "@/types/dictionary";
import { MeaningSupport } from "@/data/mock-support";

interface ExplainStepProps {
  item: SavedWordItem;
  support: MeaningSupport;
  language: LanguageMode;
  onContinue: (attempt: { provided: boolean; text?: string }) => void;
}

export function ExplainStep({
  item,
  support,
  language,
  onContinue,
}: ExplainStepProps) {
  const [text, setText] = useState("");
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [showDontKnowHelp, setShowDontKnowHelp] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();

    if (!trimmed) {
      setErrorNotice("Write something first, or choose 'I don't know'.");
      return;
    }

    setErrorNotice(null);
    onContinue({ provided: true, text: trimmed });
  };

  const handleDontKnow = () => {
    setShowDontKnowHelp(true);
    setErrorNotice(null);
  };

  const handleContinueAfterHelp = () => {
    onContinue({ provided: false });
  };

  return (
    <div className="space-y-6">
      {/* Step Header */}
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Step 2 of 4 · Explain
        </span>
        <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mt-1">
          {item.word}{" "}
          <span className="text-sm sm:text-base font-normal text-muted-foreground italic">
            · {item.partOfSpeech}
          </span>
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Target meaning: <span className="text-foreground">{item.definition}</span>
        </p>
      </div>

      {!showDontKnowHelp ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="explain-input"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Explain this meaning in your own words.
            </label>
            <textarea
              id="explain-input"
              rows={4}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (errorNotice) setErrorNotice(null);
              }}
              placeholder="In my own words, this means..."
              className="w-full rounded-md border border-border bg-white p-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none transition-colors"
            />
            {errorNotice && (
              <p className="mt-1.5 text-xs text-red-600 font-medium" role="alert">
                {errorNotice}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2.5 text-sm font-medium text-background hover:bg-foreground/90 transition-colors cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleDontKnow}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-white px-3.5 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>I don&apos;t know</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="rounded-lg border border-border bg-muted/30 p-5 space-y-3">
          <div className="flex items-center gap-1.5 text-foreground font-medium text-sm">
            <HelpCircle className="h-4 w-4 text-muted-foreground" />
            <span>Alternative Explanation</span>
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">
            {support.alternativeExplanation}
          </p>
          {language === "VI" && support.alternativeExplanationVi && (
            <p className="text-xs text-muted-foreground leading-relaxed">
              {support.alternativeExplanationVi}
            </p>
          )}

          <div className="pt-2">
            <button
              type="button"
              onClick={handleContinueAfterHelp}
              className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background hover:bg-foreground/90 transition-colors cursor-pointer"
            >
              <span>Continue to Context</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

