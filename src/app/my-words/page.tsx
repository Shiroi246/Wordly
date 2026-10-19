"use client";

import Link from "next/link";
import { Trash2, ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { useSavedWords } from "@/lib/guest-storage";
import { useLanguage } from "@/components/language-provider";

export default function MyWordsPage() {
  const { language, setLanguage } = useLanguage();
  const { savedWords, removeWord, count } = useSavedWords();

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Navbar language={language} onLanguageChange={setLanguage} />

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        {/* Page Header */}
        <header className="space-y-2 pb-6 border-b border-border">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="text-page-title font-semibold tracking-tight text-foreground">
              My Words
            </h1>
            <span className="text-metadata font-medium text-muted-foreground">
              {count === 1 ? "1 meaning saved" : `${count} meanings saved`}
            </span>
          </div>
          <p className="text-support text-muted-foreground">
            Words and meanings you chose to save.
          </p>
        </header>

        {/* Saved List or Empty State */}
        {savedWords.length === 0 ? (
          <section
            aria-label="Empty vocabulary list"
            className="py-16 text-center space-y-4 max-w-md mx-auto"
          >
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold text-foreground">
                No saved words yet
              </h2>
              <p className="text-support text-muted-foreground leading-relaxed">
                Explore the dictionary and choose the specific meanings you want to save.
              </p>
            </div>

            <div className="pt-2">
              <Link
                href="/"
                className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-surface-control px-4 py-2 text-control font-medium text-foreground hover:bg-surface-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Go to Dictionary</span>
              </Link>
            </div>
          </section>
        ) : (
          <section aria-label="Saved meanings list" className="divide-y divide-border/70">
            {savedWords.map((item) => {
              return (
                <article
                  key={item.id}
                  className="py-5 space-y-2 first:pt-0 last:pb-0"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-0.5">
                      <div className="flex items-baseline gap-2">
                        <h2 className="text-section-heading font-semibold text-foreground">
                          <Link
                            href={{
                              pathname: "/",
                              query: { word: item.word, meaning: item.id },
                            }}
                            className="underline decoration-border underline-offset-4 transition-colors hover:text-primary hover:decoration-primary focus-visible:text-primary focus-visible:decoration-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                          >
                            {item.word}
                          </Link>
                        </h2>
                        <span className="text-metadata text-muted-foreground italic">
                          · {item.partOfSpeech}
                        </span>
                      </div>

                      <p className="text-body text-foreground leading-relaxed">
                        {item.definition}
                      </p>

                      {language === "VI" && item.definitionVi && (
                        <p className="text-support text-muted-foreground leading-relaxed">
                          {item.definitionVi}
                        </p>
                      )}
                    </div>

                    {/* Actions: Destructive Remove button with restrained hover/focus styling */}
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => removeWord(item.id)}
                        aria-label={`Remove ${item.word} (${item.partOfSpeech}) meaning from My Words`}
                        title="Remove from My Words"
                        className="inline-flex min-h-11 min-w-11 items-center gap-1 rounded-md border border-transparent bg-transparent px-2 py-1 text-metadata font-medium text-muted-foreground hover:text-danger hover:border-danger/30 hover:bg-danger-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 cursor-pointer transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
}
