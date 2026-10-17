"use client";

import { useState } from "react";
import { HelpCircle, Check, ArrowRight } from "lucide-react";
import { SavedWordItem, LanguageMode } from "@/types/dictionary";
import { MeaningSupport } from "@/data/mock-support";

interface UnderstandStepProps {
  item: SavedWordItem;
  support: MeaningSupport;
  language: LanguageMode;
  onUnderstand: () => void;
}

export function UnderstandStep({
  item,
  support,
  language,
  onUnderstand,
}: UnderstandStepProps) {
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div className="space-y-6">
      {/* Step Header */}
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Step 1 of 4 · Understand
        </span>
        <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mt-1">
          {item.word}{" "}
          <span className="text-sm sm:text-base font-normal text-muted-foreground italic">
            · {item.partOfSpeech}
          </span>
        </h2>
      </div>

      {/* Fixed Dictionary Meaning */}
      <div className="rounded-lg border border-border bg-white p-5 space-y-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block mb-1">
            Fixed Dictionary Meaning
          </span>
          <p className="text-base sm:text-lg text-foreground font-medium leading-relaxed">
            {item.definition}
          </p>
          {language === "VI" && item.definitionVi && (
            <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
              {item.definitionVi}
            </p>
          )}
        </div>

        {item.example && (
          <div className="pt-2 border-t border-border/60 text-sm">
            <span className="text-xs text-muted-foreground block mb-0.5">Example</span>
            <p className="text-foreground/90 italic">&ldquo;{item.example}&rdquo;</p>
            {language === "VI" && item.exampleVi && (
              <p className="text-xs text-muted-foreground not-italic mt-0.5">
                {item.exampleVi}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Alternative Support (Expanded if requested) */}
      {showHelp && (
        <div className="rounded-lg border border-border bg-muted/30 p-5 space-y-2">
          <div className="flex items-center gap-1.5 text-foreground font-medium text-sm">
            <HelpCircle className="h-4 w-4 text-muted-foreground" />
            <span>Additional Explanation</span>
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">
            {support.alternativeExplanation}
          </p>
          {language === "VI" && support.alternativeExplanationVi && (
            <p className="text-xs text-muted-foreground leading-relaxed pt-1">
              {support.alternativeExplanationVi}
            </p>
          )}
          <p className="text-xs text-muted-foreground italic pt-1">
            This explanation supplements the fixed dictionary definition above.
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <button
          type="button"
          onClick={onUnderstand}
          className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2.5 text-sm font-medium text-background hover:bg-foreground/90 transition-colors cursor-pointer"
        >
          <Check className="h-4 w-4" />
          <span>I understand</span>
        </button>

        {!showHelp ? (
          <button
            type="button"
            onClick={() => setShowHelp(true)}
            className="inline-flex items-center gap-2 rounded-md border border-border bg-white px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            <HelpCircle className="h-4 w-4 text-muted-foreground" />
            <span>Help me understand</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onUnderstand}
            className="inline-flex items-center gap-2 rounded-md border border-border bg-white px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            <span>Continue</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

