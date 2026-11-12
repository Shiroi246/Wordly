"use client";

import { Fragment } from "react";
import Link from "next/link";
import { WordHeader } from "./word-header";
import { AddMeaningButton } from "./add-meaning-button";
import { Collocations } from "./collocations";
import type { DictionaryEntry, DictionaryMeaning } from "@/lib/dictionary/mw";
import type { LanguageMode, SavedWordItem } from "@/types/dictionary";
import type { WordFamilyItem } from "@/lib/dictionary/word-family";
import { newIdCounters, placeMeanings } from "@/lib/dictionary/note-senses";

interface ApiEntryProps {
  entries: DictionaryEntry[];
  collocations: string[];
  wordFamily: WordFamilyItem[];
  savedIds: Set<string>;
  selectedMeaningId?: string | null;
  language: LanguageMode;
  onAdd: (item: SavedWordItem) => void;
}

export function capitalizeFirst(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Stable saved id: word + part of speech + position within that part of speech. */
export function exactMeaningId(
  word: string,
  partOfSpeech: string,
  position: number
) {
  // A phrase's spaces become hyphens ("rather than" -> "rather-than"), as in Reading's sense ids.
  return `mw:${word.toLowerCase().split(" ").join("-")}:${partOfSpeech}:${position}`;
}

/** A meaning with its stable position inside its part-of-speech group. */
interface GroupedMeaning {
  meaning: DictionaryMeaning;
  /** The stable saved id (see `placeMeanings`: positional for plain senses, `n{k}` for note senses). */
  id: string;
  /** 1-based number shown to the reader (restarts inside a phrasal verb). */
  displayNumber: number;
}

/** One shared header for the searched word, then meanings grouped by part of speech. */
export function ApiEntry({
  entries,
  collocations,
  wordFamily,
  savedIds,
  selectedMeaningId,
  language,
  onAdd,
}: ApiEntryProps) {
  const word = entries[0].word;
  const groups = new Map<string, GroupedMeaning[]>();
  const counters = newIdCounters();

  for (const entry of entries) {
    const items = groups.get(entry.partOfSpeech) ?? [];
    const idBase = `${word.toLowerCase().split(" ").join("-")}:${entry.partOfSpeech}`;

    for (const { meaning, id } of placeMeanings(entry, entry.partOfSpeech, idBase, counters)) {
      const previous = items[items.length - 1];
      const samePhrase =
        previous !== undefined && previous.meaning.phrase === meaning.phrase;

      items.push({
        meaning,
        id,
        displayNumber: samePhrase && previous ? previous.displayNumber + 1 : 1,
      });
    }

    groups.set(entry.partOfSpeech, items);
  }

  const ipa = entries.find((entry) => entry.pronunciation)?.pronunciation;
  const audio = entries.find((entry) => entry.audio)?.audio ?? null;

  return (
    <div className="space-y-6">
      <WordHeader
        word={word}
        ipa={ipa ? `/${ipa}/` : null}
        audioUrl={audio}
      />

      <section aria-label="Definitions and meanings">
        <h2 className="sr-only">Meanings</h2>

        {Array.from(groups, ([partOfSpeech, items]) => (
          <div key={partOfSpeech}>
            <h2 className="pt-2 pb-1 text-lg font-semibold text-foreground">
  {capitalizeFirst(partOfSpeech)}
</h2>

            {items.map(({ meaning, id, displayNumber }, index) => {
              // Stable per word + part of speech + position; the definition
              // text itself is stored on the saved item.
              const definition = capitalizeFirst(meaning.definition);
              const example = meaning.examples[0];

              const startsPhrase =
                meaning.phrase !== undefined &&
                meaning.phrase !== items[index - 1]?.meaning.phrase;

              return (
                <Fragment key={id}>
                  {startsPhrase && (
  <div className="pt-4">
    <h3 className="text-body font-semibold text-foreground">
      {meaning.phrase}
    </h3>
    <p className="mt-0.5 text-metadata text-muted-foreground">
      Phrasal verb
    </p>
  </div>
)}

                  <article
                    id={`meaning-${id}`}
                    className={`scroll-mt-20 border-b border-border/70 py-5 last:border-b-0 ${
                      selectedMeaningId === id
                        ? "border-l-2 border-l-foreground/40 pl-3"
                        : ""
                    }`}
                  >
                    <div className="grid grid-cols-[1.25rem_minmax(0,1fr)_6rem] items-start gap-x-4">
                      <span className="pt-px text-body font-semibold text-muted-foreground">
                        {displayNumber}
                      </span>

                      <div className="min-w-0">
                        <p className="text-body font-medium leading-relaxed text-foreground">
                          {definition}
                        </p>

                        {language === "VI" && meaning.definitionVi && (
                          <p className="mt-1 text-support leading-relaxed text-vi">
                            {meaning.definitionVi}
                          </p>
                        )}

                        {example && (
                          <div className="mt-3 border-l-2 border-border pl-3 text-support">
                            <p className="italic text-foreground/90">
                              &ldquo;{example}&rdquo;
                            </p>
                          </div>
                        )}

                        {meaning.usageNotes &&
                          meaning.usageNotes.length > 0 && (
                            <div className="mt-3 space-y-1 text-metadata leading-relaxed text-muted-foreground/80">
                              {meaning.usageNotes.map((note) => (
                                <p key={note}>{note}</p>
                              ))}
                            </div>
                          )}

                        {meaning.synonyms && meaning.synonyms.length > 0 && (
                          <p className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-support">
                            <span className="text-metadata text-muted-foreground">
                              Synonyms
                            </span>
                            {meaning.synonyms.map((synonym, index) => (
                              <Fragment key={synonym}>
                                {index > 0 && (
                                  <span
                                    aria-hidden="true"
                                    className="text-muted-foreground"
                                  >
                                    ·
                                  </span>
                                )}
                                <Link
                                  href={`/dictionary?word=${encodeURIComponent(synonym)}`}
                                  className="font-medium text-foreground underline-offset-4 hover:underline"
                                >
                                  {synonym}
                                </Link>
                              </Fragment>
                            ))}
                          </p>
                        )}
                      </div>

                      <div className="flex justify-end">
                        <AddMeaningButton
                          word={word}
                          partOfSpeech={partOfSpeech}
                          number={displayNumber}
                          isAdded={savedIds.has(id)}
                          onAdd={() =>
                            onAdd({
                              id,
                              word,
                              partOfSpeech,
                              definition,
                              ...(meaning.definitionVi
                                ? { definitionVi: meaning.definitionVi }
                                : {}),
                              ...(example ? { example } : {}),
                              dateAdded: new Date().toISOString(),
                            })
                          }
                        />
                      </div>
                    </div>
                  </article>
                </Fragment>
              );
            })}
          </div>
        ))}
      </section>

      {collocations.length > 0 && <Collocations collocations={collocations} />}
      {wordFamily.length > 0 && (
  <section className="border-t border-border pt-6 pb-4">
    <h2 className="text-section-heading font-semibold tracking-tight text-foreground">
      Word family
    </h2>

    <ul className="mt-4 grid grid-cols-1">
      {wordFamily.map((item) => (
        <li
          key={item.word}
          className="flex items-baseline justify-between gap-4 border-b border-border py-2"
        >
          <Link
            href={`/dictionary?word=${encodeURIComponent(item.word)}`}
            className="text-support font-medium text-foreground hover:underline underline-offset-4"
          >
            {item.word}
          </Link>
          <span className="text-metadata italic text-muted-foreground">
            {item.partOfSpeech}
          </span>
        </li>
      ))}
    </ul>
  </section>
)}
    </div>
  );
}