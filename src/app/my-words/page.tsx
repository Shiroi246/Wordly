"use client";

import { useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Trash2 } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { useSavedWords } from "@/lib/guest-storage";
import { useLanguage } from "@/components/language-provider";
import { SourceNote } from "@/components/source-note";
import { groupDictionaryLinks } from "@/lib/my-words-links";
import type { SavedWordItem } from "@/types/dictionary";
import { ACTIVE_POOL_SIZE } from "@/data/practice-session";
import { isReviewReady } from "@/lib/review-schedule";
import { useReviewClock } from "@/components/use-review-clock";

interface MeaningGroup {
  key: string;
  word: string;
  partOfSpeech: string;
  meanings: SavedWordItem[];
}

function capitalizeFirst(word: string): string {
  return word.charAt(0).toLocaleUpperCase() + word.slice(1);
}

// Presentation only: every saved meaning stays its own item with its own ID.
function groupSavedMeanings(items: SavedWordItem[]): MeaningGroup[] {
  const groups = new Map<string, MeaningGroup>();

  for (const item of items) {
    const key = `${item.word.trim().toLocaleLowerCase()}|${item.partOfSpeech
      .trim()
      .toLocaleLowerCase()}`;
    const existing = groups.get(key);
    if (existing) {
      existing.meanings.push(item);
    } else {
      groups.set(key, {
        key,
        word: item.word,
        partOfSpeech: item.partOfSpeech,
        meanings: [item],
      });
    }
  }

  return Array.from(groups.values());
}

export default function MyWordsPage() {
  const { language, setLanguage } = useLanguage();
  const { savedWords, removeWord, count } = useSavedWords();
  const groups = useMemo(() => groupSavedMeanings(savedWords), [savedWords]);
  const countLabel = count === 1 ? "1 meaning" : `${count} meanings`;
  const now = useReviewClock();
  const readyCount = savedWords.filter(item => isReviewReady(item, now)).length;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Navbar language={language} onLanguageChange={setLanguage} />

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        {/* Page Header */}
        <header className="space-y-3 pb-6 border-b border-border">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <div className="space-y-1">
              <h1 className="text-page-title font-semibold tracking-tight text-foreground">
                My Words
              </h1>
              <p className="text-support text-muted-foreground">
                {count === 0
                  ? "Words and meanings you chose to save."
                  : `${countLabel} saved`}
              </p>
              {count > 0 && (
                <p className="flex gap-4 pt-1 text-metadata text-muted-foreground">
                  <span>
                    <span aria-hidden="true" className="mr-1 text-primary">
                      ★
                    </span>
                    New
                  </span>
                  <span>
                    <span aria-hidden="true" className="mr-1 text-warning">
                      ↻
                    </span>
                    Review
                  </span>
                </p>
              )}
            </div>
            {count > 0 && (
              <Link
                href={readyCount > 0 ? "/practice?start=1" : "/practice"}
                className="inline-flex min-h-11 items-center rounded-md bg-primary px-5 text-control font-semibold text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                {readyCount > 0 ? `Practice ${Math.min(readyCount, ACTIVE_POOL_SIZE)} ${readyCount === 1 ? "meaning" : "meanings"}` : "Review schedule"}
              </Link>
            )}
          </div>
        </header>

        {/* Saved List or Empty State */}
        {savedWords.length === 0 ? (
          <section
            aria-label="Empty vocabulary list"
            className="py-16 text-center space-y-4 max-w-md mx-auto"
          >
            <Image
              src="/illustrations/saved-meaning-empty.svg"
              width={173}
              height={125}
              alt=""
              aria-hidden="true"
              className="mx-auto"
            />
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold text-foreground">
                No saved words yet
              </h2>
              <p className="text-support text-muted-foreground leading-relaxed">
                Start a reading, look up words as you go, and save the meanings you want to learn.
              </p>
            </div>

            <div className="pt-2">
              <Link
                href="/reading"
                className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-surface-control px-4 py-2 text-control font-medium text-foreground hover:bg-surface-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Go to Reading</span>
              </Link>
            </div>
          </section>
        ) : (
          <section aria-label="Saved meanings list" className="space-y-9">
            {groups.map((group) => {
              const links = groupDictionaryLinks(group);
              return (
              <article key={group.key} className="space-y-2">
                <div className="flex items-baseline gap-2">
                  <h2 className="text-section-heading font-semibold text-foreground">
                    <Link
                      // Wordly navigation whatever the source: one saved meaning opens that exact meaning; several stay word-level.
                      // An external source URL appears only in the source attribution.
                      href={{ pathname: "/dictionary", query: links.heading }}
                      className="underline decoration-border underline-offset-4 transition-colors hover:text-primary hover:decoration-primary focus-visible:text-primary focus-visible:decoration-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      {capitalizeFirst(group.word)}
                    </Link>
                  </h2>
                  <span className="text-metadata font-medium text-text-secondary italic">
                    · {group.partOfSpeech}
                  </span>
                </div>

                <ul className="space-y-6 pl-6 pt-1">
                  {group.meanings.map((item) => (
                    <li
                      key={item.id}
                      className="group relative flex items-start justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        {item.hasPracticed !== true ? (
                          <span
                            role="img"
                            aria-label="New"
                            title="New"
                            className="absolute -left-9 top-0 w-4 text-center text-body leading-relaxed text-primary"
                          >
                            ★
                          </span>
                        ) : item.needsAnotherLook === true ? (
                          <span
                            role="img"
                            aria-label="Review"
                            title="Review"
                            className="absolute -left-9 top-0 w-4 text-center text-body leading-relaxed text-warning"
                          >
                            ↻
                          </span>
                        ) : null}
                        <p className="text-body text-foreground leading-relaxed">
                          {links.meaningRoutes[item.id] ? (
                            // Several meanings of one word: each opens its own exact Dictionary meaning.
                            <Link
                              href={{ pathname: "/dictionary", query: links.meaningRoutes[item.id] }}
                              className="underline decoration-border underline-offset-4 transition-colors hover:text-primary hover:decoration-primary focus-visible:text-primary focus-visible:decoration-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                            >
                              {item.definition}
                            </Link>
                          ) : (
                            item.definition
                          )}
                        </p>
                        {item.source && (
                          <>
                            {item.sourceWord && item.sourceWord.toLocaleLowerCase() !== item.word.toLocaleLowerCase() && (
                              <p className="text-metadata text-muted-foreground">
                                In your reading: “{item.sourceWord}”
                              </p>
                            )}
                            <SourceNote source={item.source} />
                          </>
                        )}
                        {language === "VI" && item.definitionVi && (
                          <p
                            lang="vi"
                            className="text-support text-vi leading-relaxed"
                          >
                            {item.definitionVi}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeWord(item.id)}
                        aria-label={`Remove ${item.word} (${item.partOfSpeech}) meaning: ${item.definition}`}
                        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border border-border bg-transparent px-2.5 text-metadata font-medium text-muted-foreground transition-colors hover:border-danger/40 hover:bg-danger-subtle hover:text-danger focus-visible:border-danger/40 focus-visible:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              </article>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
}
