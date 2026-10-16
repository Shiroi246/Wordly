"use client";

import { Plus, Check } from "lucide-react";
import { Meaning, LanguageMode, SavedWordItem } from "@/types/dictionary";
import { MeaningTag } from "./meaning-tag";

interface MeaningItemProps {
  meaning: Meaning;
  index: number;
  word: string;
  partOfSpeech: string;
  language: LanguageMode;
  isAdded: boolean;
  onAdd: (item: SavedWordItem) => void;
}

export function MeaningItem({
  meaning,
  index,
  word,
  partOfSpeech,
  language,
  isAdded,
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
    <article className="py-5 border-b border-border/70 last:border-b-0 space-y-3">
      {/* Top row: Frequency hierarchy and single-symbol Add button */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-foreground">
            {index}. {meaning.frequencyLabel}
          </span>
        </div>

        {isAdded ? (
          <span
            aria-label={`${word} (${partOfSpeech}) meaning ${index} is saved to My Words`}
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
            aria-label={`Add ${word} (${partOfSpeech}) meaning ${index} to My Words`}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors border border-border text-foreground hover:bg-muted cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        )}
      </div>

      {/* Clickable Tags */}
      {meaning.tags && meaning.tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {meaning.tags.map((tag) => (
            <MeaningTag key={tag} label={tag} category="register" />
          ))}
        </div>
      )}

      {/* English & Vietnamese definitions */}
      <div className="space-y-1">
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
      <div className="pl-3 border-l-2 border-border space-y-0.5 text-sm">
        <p className="text-foreground/90 italic">
          &ldquo;{meaning.example}&rdquo;
        </p>
        {language === "VI" && meaning.exampleVi && (
          <p className="text-xs text-muted-foreground not-italic">
            {meaning.exampleVi}
          </p>
        )}
      </div>

      {/* Collocations */}
      {meaning.collocations && meaning.collocations.length > 0 && (
        <div className="pt-1">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground block mb-1.5">
            Collocations
          </span>
          <div className="flex flex-wrap gap-1.5">
            {meaning.collocations.map((collocation) => (
              <span
                key={collocation}
                className="inline-flex items-center rounded border border-border px-2 py-0.5 text-xs text-foreground/80 bg-white"
              >
                {collocation}
              </span>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
