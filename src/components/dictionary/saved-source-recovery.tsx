"use client";

import { SourceNote } from "@/components/source-note";
import type { LanguageMode, SavedWordItem } from "@/types/dictionary";

/**
 * Error/recovery state for a saved external-source (Wiktionary) meaning whose current source entry cannot be shown. It
 * is not the normal Dictionary presentation: it says plainly why, and keeps the learner's saved vocabulary visible from
 * the saved item (word, part of speech, source definition, Vietnamese when present, attribution). It never substitutes
 * another sense or another dictionary, and it never shows `item.example` (for a Reading save that is the encounter
 * sentence, not a dictionary example).
 *
 * - "unavailable": the provider could not be reached; this says nothing about the sense.
 * - "stale": the provider answered but no longer has this exact sense.
 */
export function SavedSourceRecovery({
  state,
  word,
  item,
  language,
  onRetry,
}: {
  state: "unavailable" | "stale";
  word: string;
  item?: SavedWordItem;
  language: LanguageMode;
  onRetry?: () => void;
}) {
  return (
    <div className="space-y-4" role="status" data-saved-source-recovery={state}>
      <h1 className="text-2xl font-semibold tracking-tight capitalize">{item?.word ?? word}</h1>
      <p className="text-support leading-6 text-muted-foreground">
        {state === "unavailable"
          ? "The current Wiktionary entry couldn’t be loaded right now, so this is the meaning as you saved it."
          : "The current Wiktionary entry no longer matches this saved meaning, so it is shown here as you saved it."}
        {state === "unavailable" && onRetry && (
          <>
            {" "}
            <button type="button" onClick={onRetry} className="underline underline-offset-2 hover:text-foreground">
              Try again
            </button>
          </>
        )}
      </p>
      {item && (
        <section aria-label="Saved meaning" className="rounded-lg border border-border bg-surface-subtle p-4">
          <p className="text-metadata italic text-muted-foreground">{item.partOfSpeech}</p>
          <p className="mt-1 text-body font-medium leading-relaxed text-foreground">{item.definition}</p>
          {language === "VI" && item.definitionVi && (
            <p lang="vi" className="mt-1 text-support leading-relaxed text-vi">{item.definitionVi}</p>
          )}
          <SourceNote source={item.source} className="mt-2" />
        </section>
      )}
    </div>
  );
}
