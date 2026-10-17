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
        <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
          {meaning.frequencyLabel.replace(" meaning", "")}
        </h2>

        {isAdded ? (
          <span
            aria-label={`${word} (${partOfSpeech}) meaning is saved to My Words`}
            title="Saved to My Words. Removal is available in My Words."
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium border border-emerald-600/30 bg-emerald-50 text-emerald-800 select-none cursor-default"
          >
            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span>Added</span>
          </span>
        ) : (
          <button
            type="button"
            onClick={handleAddClick}
            aria-label={`Add ${word} (${partOfSpeech}) ${meaning.frequencyLabel.toLowerCase()} to My Words`}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors border border-border text-foreground hover:bg-muted cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        )}
      </div>

      {/* English & Vietnamese definitions */}
      <div className="mt-3 space-y-1">
        <p className="text-base text-foreground leading-relaxed">
          {meaning.definition}
        </p>
        {language === "VI" && (
          <p className="text-sm text-muted-foreground leading-relaxed">
            {meaning.definitionVi}
          </p>
        )}
      </div>

      {/* Example sentence */}
      <div className="mt-3 space-y-0.5 border-l-2 border-border pl-3 text-sm">
        <p className="text-foreground/90 italic">
          &ldquo;{meaning.example}&rdquo;
        </p>
        {language === "VI" && meaning.exampleVi && (
          <p className="text-sm text-muted-foreground not-italic">
            {meaning.exampleVi}
          </p>
        )}
      </div>

      {/* Collocations */}
      {meaning.collocations && meaning.collocations.length > 0 && (
        <div className="mt-3">
          <span className="text-sm font-medium text-muted-foreground block mb-1">
            Collocations
          </span>
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-foreground/80">
            {meaning.collocations.map((collocation) => (
              <li key={collocation}>{collocation}</li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}
