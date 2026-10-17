"use client";

import { ArrowRight, Lightbulb } from "lucide-react";
import { SavedWordItem, LanguageMode } from "@/types/dictionary";
import { MeaningSupport } from "@/data/mock-support";

interface ContextStepProps {
  item: SavedWordItem;
  support: MeaningSupport;
  language: LanguageMode;
  onNext: () => void;
}

export function ContextStep({
  item,
  support,
  onNext,
}: ContextStepProps) {
  return (
    <div className="space-y-6">
      {/* Step Header */}
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Step 3 of 4 · Context
        </span>
        <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mt-1">
          {item.word}{" "}
          <span className="text-sm sm:text-base font-normal text-muted-foreground italic">
            · {item.partOfSpeech}
          </span>
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Understanding the word in a complete, natural sentence.
        </p>
      </div>

      {/* Context Sentence Card */}
      <div className="rounded-lg border border-border bg-white p-5 space-y-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block mb-2">
            Example Context
          </span>
          <p className="text-base sm:text-lg text-foreground font-medium leading-relaxed italic">
            &ldquo;{support.contextSentence}&rdquo;
          </p>
        </div>

        {/* Why the word fits */}
        <div className="rounded-md border border-border/80 bg-muted/40 p-3.5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-foreground">
            <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
            <span>Why this word fits</span>
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">
            {support.contextExplanation}
          </p>
        </div>
      </div>

      {/* Action */}
      <div className="pt-2">
        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2.5 text-sm font-medium text-background hover:bg-foreground/90 transition-colors cursor-pointer"
        >
          <span>Next: Try it</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

