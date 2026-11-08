"use client";

import { AddMeaningButton } from "./add-meaning-button";
import { Meaning, LanguageMode, SavedWordItem } from "@/types/dictionary";

interface MeaningItemProps {
  meaning: Meaning;
  number: number;
  word: string;
  partOfSpeech: string;
  language: LanguageMode;
  isAdded: boolean;
  isSelected?: boolean;
  onAdd: (item: SavedWordItem) => void;
}

export function MeaningItem({
  meaning,
  number,
  word,
  partOfSpeech,
  language,
  isAdded,
  isSelected = false,
  onAdd,
}: MeaningItemProps) {
  const handleAddClick = () => {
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
      <div className="grid grid-cols-[1.25rem_minmax(0,1fr)_6rem] items-start gap-x-4">
        <span className="pt-px text-body font-semibold text-muted-foreground">
          {number}
        </span>

        <div className="min-w-0">
          {/* English & Vietnamese definitions */}
          <div className="space-y-1">
            <p className="text-body font-medium leading-relaxed text-foreground">
              {meaning.definition}
            </p>

            {language === "VI" && (
              <p className="text-support leading-relaxed text-muted-foreground">
                {meaning.definitionVi}
              </p>
            )}
          </div>

          {/* Example sentence */}
          <div className="mt-3 space-y-0.5 border-l-2 border-border pl-3 text-support">
            <p className="italic text-foreground/90">
              &ldquo;{meaning.example}&rdquo;
            </p>

            {language === "VI" && meaning.exampleVi && (
              <p className="text-support not-italic text-muted-foreground">
                {meaning.exampleVi}
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end">
          <AddMeaningButton
            word={word}
            partOfSpeech={partOfSpeech}
            number={number}
            isAdded={isAdded}
            onAdd={handleAddClick}
          />
        </div>
      </div>
    </article>
  );
}