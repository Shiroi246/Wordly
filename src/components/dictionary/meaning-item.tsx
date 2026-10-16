import { Plus, Check } from "lucide-react";
import { Meaning, LanguageMode } from "@/types/dictionary";

interface MeaningItemProps {
  meaning: Meaning;
  index: number;
  word: string;
  partOfSpeech: string;
  language: LanguageMode;
  isAdded: boolean;
  onToggleAdd: (id: string) => void;
}

export function MeaningItem({
  meaning,
  index,
  word,
  partOfSpeech,
  language,
  isAdded,
  onToggleAdd,
}: MeaningItemProps) {
  return (
    <article className="py-5 border-b border-border/70 last:border-b-0 space-y-3">
      {/* Top row: labels and + Add button */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-semibold text-muted-foreground mr-1">
            {index}.
          </span>
          {meaning.labels.map((label) => (
            <span
              key={label}
              className="inline-flex items-center rounded border border-border px-1.5 py-0.5 text-xs font-medium text-muted-foreground bg-muted/40"
            >
              {label}
            </span>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onToggleAdd(meaning.id)}
          aria-label={
            isAdded
              ? `Added ${word} (${partOfSpeech}) meaning ${index} to My Words`
              : `Add ${word} (${partOfSpeech}) meaning ${index} to My Words`
          }
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors border ${
            isAdded
              ? "border-emerald-600/30 bg-emerald-50 text-emerald-800"
              : "border-border text-foreground hover:bg-muted"
          }`}
        >
          {isAdded ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              <span>✓ Added</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              <span>+ Add</span>
            </>
          )}
        </button>
      </div>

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

