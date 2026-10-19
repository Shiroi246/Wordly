"use client";

import { Plus, Check } from "lucide-react";
import { Meaning, LanguageMode, SavedWordItem } from "@/types/dictionary";

interface MeaningItemProps {
  meaning: Meaning;
  word: string;
  partOfSpeech: string;
  language: LanguageMode;
  isAdded: boolean;
  isSelected?: boolean;
  onAdd: (item: SavedWordItem) => void;
}

export function MeaningItem({
  meaning,
  word,
  partOfSpeech,
  language,
  isAdded,
  isSelected = false,
  onAdd,
}: MeaningItemProps) {
  const handleAddClick = () => {
    if (isAdded) return;
    onAdd({
      id: meaning.id,
      word,
      partOfSpeech,
      definition: meaning.definition,
      definitionVi: meaning.definitionVi,
      example: meaning.example,
      exampleVi: meaning.exampleVi,
      dateAdded: new Date().toISOString(),
    });
  };

  return (
    <article
      id={`meaning-${meaning.id}`}
      className={`scroll-mt-20 border-b border-border/70 py-5 last:border-b-0 ${
        isSelected ? "border-l-2 border-l-foreground/40 pl-3" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-section-heading font-semibold tracking-tight text-foreground">
          {meaning.frequencyLabel.replace(" meaning", "")}
        </h2>

        <button
          type="button"
          onClick={handleAddClick}
          disabled={isAdded}
          aria-label={
            isAdded
              ? `${word} (${partOfSpeech}) meaning is saved to My Words`
              : `Add ${word} (${partOfSpeech}) ${meaning.frequencyLabel.toLowerCase()} to My Words`
          }
          title={
            isAdded
              ? "Saved to My Words. Removal is available in My Words."
              : undefined
          }
          className={`inline-flex min-h-11 min-w-24 items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-control font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
            isAdded
              ? "cursor-default border-success/30 bg-success-subtle text-success"
              : "cursor-pointer border-primary/30 bg-primary-subtle/50 text-primary hover:border-primary/60 hover:bg-primary-subtle"
          }`}
        >
          {isAdded ? (
            <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
          ) : (
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{isAdded ? "Added" : "Add"}</span>
        </button>
      </div>

      {/* English & Vietnamese definitions */}
      <div className="mt-3 space-y-1">
        <p className="text-body text-foreground leading-relaxed font-medium">
          {meaning.definition}
        </p>
        {language === "VI" && (
          <p className="text-support text-muted-foreground leading-relaxed">
            {meaning.definitionVi}
          </p>
        )}
      </div>

      {/* Example sentence */}
      <div className="mt-3 space-y-0.5 border-l-2 border-border pl-3 text-support">
        <p className="text-foreground/90 italic">
          &ldquo;{meaning.example}&rdquo;
        </p>
        {language === "VI" && meaning.exampleVi && (
          <p className="text-support text-muted-foreground not-italic">
            {meaning.exampleVi}
          </p>
        )}
      </div>

      {/* Collocations */}
      {meaning.collocations && meaning.collocations.length > 0 && (
        <div className="mt-3">
          <span className="text-support font-medium text-muted-foreground block mb-1">
            Collocations
          </span>
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-support text-foreground/80">
            {meaning.collocations.map((collocation) => (
              <li key={collocation}>{collocation}</li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}
