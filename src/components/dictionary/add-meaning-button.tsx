"use client";

import { Plus, Check } from "lucide-react";

interface AddMeaningButtonProps {
  word: string;
  partOfSpeech: string;
  number: number;
  isAdded: boolean;
  onAdd: () => void;
}

export function AddMeaningButton({
  word,
  partOfSpeech,
  number,
  isAdded,
  onAdd,
}: AddMeaningButtonProps) {
  return (
    <button
      type="button"
      onClick={() => {
        if (!isAdded) onAdd();
      }}
      disabled={isAdded}
      aria-label={
        isAdded
          ? `${word} (${partOfSpeech}) meaning is saved to My Words`
          : `Add ${word} (${partOfSpeech}) meaning ${number} to My Words`
      }
      title={
        isAdded
          ? "Saved to My Words. Removal is available in My Words."
          : undefined
      }
      className={`inline-flex min-h-11 w-24 shrink-0 items-center justify-center gap-1.5 rounded-md border px-3 text-support font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
        isAdded
          ? "cursor-default border-transparent bg-success/15 text-success"
          : "cursor-pointer border-primary text-primary hover:bg-primary-subtle"
      }`}
    >
      {isAdded ? (
        <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
      ) : (
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span>{isAdded ? "Added" : "Add"}</span>
    </button>
  );
}
