"use client";

import { useState } from "react";
import { Check, HelpCircle, ArrowRight } from "lucide-react";
import { SavedWordItem, LanguageMode } from "@/types/dictionary";
import { MeaningSupport } from "@/data/mock-support";

interface TryItStepProps {
  item: SavedWordItem;
  support: MeaningSupport;
  language: LanguageMode;
  isLastWord: boolean;
  onComplete: (attempt: { provided: boolean; text?: string }) => void;
}

export function TryItStep({
  item,
  support,
  isLastWord,
  onComplete,
}: TryItStepProps) {
  const [text, setText] = useState("");
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [showSample, setShowSample] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();

    if (!trimmed) {
      setErrorNotice("Write something first, or choose 'I don't know yet'.");
      return;
    }

    setErrorNotice(null);
    onComplete({ provided: true, text: trimmed });
  };

  const handleDontKnowYet = () => {
    setShowSample(true);
    setErrorNotice(null);
  };

  const handleContinueAfterSample = () => {
    onComplete({ provided: false });
  };

  return (
    <div className="space-y-6">
      {/* Step Header */}
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Step 4 of 4 · Try it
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

      {!showSample ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="try-it-input"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Write your own sentence using <span className="font-semibold">{item.word}</span>.
            </label>
            <textarea
              id="try-it-input"
              rows={4}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (errorNotice) setErrorNotice(null);
              }}
              placeholder={`Write a sentence using ${item.word} in this meaning...`}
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
              <Check className="h-4 w-4" />
              <span>{isLastWord ? "Complete session" : "Next word"}</span>
            </button>

            <button
              type="button"
              onClick={handleDontKnowYet}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-white px-3.5 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>I don&apos;t know yet</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="rounded-lg border border-border bg-muted/30 p-5 space-y-3">
          <div className="flex items-center gap-1.5 text-foreground font-medium text-sm">
            <HelpCircle className="h-4 w-4 text-muted-foreground" />
            <span>Sample Sentence</span>
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed italic">
            &ldquo;{support.sampleSentence}&rdquo;
          </p>
          <p className="text-xs text-muted-foreground">
            Seeing helpful examples builds natural intuition. You can practice writing your own sentence in upcoming sessions.
          </p>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleContinueAfterSample}
              className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background hover:bg-foreground/90 transition-colors cursor-pointer"
            >
              <span>{isLastWord ? "Complete session" : "Next word"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

