"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, Clock, Target, ArrowRight } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { UnderstandStep } from "@/components/learn/understand-step";
import { ExplainStep } from "@/components/learn/explain-step";
import { ContextStep } from "@/components/learn/context-step";
import { TryItStep } from "@/components/learn/try-it-step";
import { useSavedWords } from "@/lib/guest-storage";
import { SavedWordItem, LanguageMode, LearnAttempt } from "@/types/dictionary";
import { getMeaningSupport } from "@/data/mock-support";

type SessionState = "hub" | "active" | "complete";
type LearnPhase = "understand" | "explain" | "context" | "try_it";

export default function LearnPage() {
  const [language, setLanguage] = useState<LanguageMode>("EN");
  const { savedWords, updateWordStatus } = useSavedWords();

  // Session state
  const [sessionState, setSessionState] = useState<SessionState>("hub");
  const [sessionQueue, setSessionQueue] = useState<SavedWordItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentPhase, setCurrentPhase] = useState<LearnPhase>("understand");
  const [, setSessionAttempts] = useState<Record<string, LearnAttempt>>({});
  const [completedItems, setCompletedItems] = useState<SavedWordItem[]>([]);

  // Filter unlearned new meanings
  const newMeanings = useMemo(() => {
    return savedWords.filter((w) => !w.status || w.status === "NEW");
  }, [savedWords]);

  const learningMeanings = useMemo(() => {
    return savedWords.filter((w) => w.status === "LEARNING");
  }, [savedWords]);

  // Start learning session
  const handleStartSession = () => {
    if (newMeanings.length === 0) return;

    // Edge cases:
    // 1 item -> 1-word session
    // 2-4 items -> all 2-4
    // 5+ items -> batch first 4
    const batchSize = newMeanings.length >= 5 ? 4 : newMeanings.length;
    const sessionBatch = newMeanings.slice(0, batchSize);

    setSessionQueue(sessionBatch);
    setCurrentIndex(0);
    setCurrentPhase("understand");
    setSessionAttempts({});
    setSessionState("active");
  };

  const handleRecordAttempt = (
    wordId: string,
    type: "explanation" | "sentence",
    data: { provided: boolean; text?: string }
  ) => {
    setSessionAttempts((prev) => ({
      ...prev,
      [wordId]: {
        ...prev[wordId],
        [type]: data,
      },
    }));
  };

  const handleFinishWord = () => {
    const currentWord = sessionQueue[currentIndex];
    if (currentWord) {
      // Transition status: NEW -> LEARNING
      updateWordStatus(currentWord.id, "LEARNING");
    }

    if (currentIndex + 1 < sessionQueue.length) {
      setCurrentIndex((prev) => prev + 1);
      setCurrentPhase("understand");
    } else {
      setCompletedItems(sessionQueue);
      setSessionState("complete");
    }
  };

  const handleExitSession = () => {
    setSessionState("hub");
  };

  // --- RENDER ACTIVE SESSION ---
  if (sessionState === "active" && sessionQueue.length > 0) {
    const currentItem = sessionQueue[currentIndex];
    const support = getMeaningSupport(currentItem.id, currentItem.definition);
    const isLastWord = currentIndex === sessionQueue.length - 1;

    return (
      <div className="min-h-screen bg-white text-foreground flex flex-col">
        <Navbar language={language} onLanguageChange={setLanguage} />

        <main className="flex-1 mx-auto w-full max-w-2xl px-4 sm:px-6 py-6 sm:py-10 space-y-6">
          {/* Top Session Progress Bar */}
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-muted-foreground">
              <span className="font-semibold text-foreground">
                Word {currentIndex + 1} of {sessionQueue.length}
              </span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{currentPhase.replace("_", " ")}</span>
            </div>

            <button
              type="button"
              onClick={handleExitSession}
              className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              Exit session
            </button>
          </div>

          {/* Active Phase Component */}
          {currentPhase === "understand" && (
            <UnderstandStep
              item={currentItem}
              support={support}
              language={language}
              onUnderstand={() => setCurrentPhase("explain")}
            />
          )}

          {currentPhase === "explain" && (
            <ExplainStep
              item={currentItem}
              support={support}
              language={language}
              onContinue={(attempt) => {
                handleRecordAttempt(currentItem.id, "explanation", attempt);
                setCurrentPhase("context");
              }}
            />
          )}

          {currentPhase === "context" && (
            <ContextStep
              item={currentItem}
              support={support}
              language={language}
              onNext={() => setCurrentPhase("try_it")}
            />
          )}

          {currentPhase === "try_it" && (
            <TryItStep
              item={currentItem}
              support={support}
              language={language}
              isLastWord={isLastWord}
              onComplete={(attempt) => {
                handleRecordAttempt(currentItem.id, "sentence", attempt);
                handleFinishWord();
              }}
            />
          )}
        </main>
      </div>
    );
  }

  // --- RENDER COMPLETION VIEW ---
  if (sessionState === "complete") {
    const isSingleWordSession = completedItems.length === 1;

    return (
      <div className="min-h-screen bg-white text-foreground flex flex-col">
        <Navbar language={language} onLanguageChange={setLanguage} />

        <main className="flex-1 mx-auto w-full max-w-2xl px-4 sm:px-6 py-10 sm:py-16 space-y-8">
          <div className="space-y-2 border-b border-border pb-6">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Session Finished
            </span>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              Learning complete
            </h1>
            <p className="text-sm text-muted-foreground">
              {completedItems.length}{" "}
              {completedItems.length === 1 ? "meaning" : "meanings"} completed initial learning.
            </p>
          </div>

          {/* List of learned items with status changes */}
          <section aria-label="Learned meanings" className="divide-y divide-border/70">
            {completedItems.map((item) => (
              <div key={item.id} className="py-4 flex items-start justify-between gap-4 first:pt-0 last:pb-0">
                <div className="space-y-0.5">
                  <div className="flex items-baseline gap-2">
                    <span className="font-semibold text-foreground">{item.word}</span>
                    <span className="text-xs text-muted-foreground italic">· {item.partOfSpeech}</span>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-1">{item.definition}</p>
                </div>

                <div className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs font-medium text-foreground bg-muted/30 shrink-0">
                  <span className="text-muted-foreground">NEW</span>
                  <span aria-hidden="true">→</span>
                  <span className="font-semibold text-foreground">LEARNING</span>
                </div>
              </div>
            ))}
          </section>

          {/* Gentle suggestion if single-word session */}
          {isSingleWordSession && (
            <div className="rounded-lg border border-border/80 bg-muted/20 p-4 space-y-1 text-sm">
              <p className="text-foreground font-medium">Want a fuller session next time?</p>
              <p className="text-muted-foreground text-xs leading-relaxed">
                Explore more words in the Dictionary and add specific meanings to My Words.
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/my-words"
              className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2.5 text-sm font-medium text-background hover:bg-foreground/90 transition-colors"
            >
              <span>Back to My Words</span>
            </Link>

            <button
              type="button"
              onClick={() => setSessionState("hub")}
              className="inline-flex items-center gap-2 rounded-md border border-border bg-white px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted transition-colors cursor-pointer"
            >
              <span>Back to Learn Hub</span>
            </button>

            {isSingleWordSession && (
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors px-2 py-1"
              >
                <span>Explore Dictionary</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </main>
      </div>
    );
  }

  // --- RENDER LEARN HUB (DEFAULT) ---
  return (
    <div className="min-h-screen bg-white text-foreground flex flex-col">
      <Navbar language={language} onLanguageChange={setLanguage} />

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-8 sm:py-12 space-y-10">
        {/* Hub Header */}
        <header className="space-y-2 pb-6 border-b border-border">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Learn
          </h1>
          <p className="text-sm text-muted-foreground">
            Acquire and understand your newly saved vocabulary.
          </p>
        </header>

        {/* SECTION 1: NEW WORDS (FUNCTIONAL) */}
        <section aria-labelledby="new-words-heading" className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 id="new-words-heading" className="text-lg font-semibold text-foreground">
                New words
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Meanings saved to My Words that have not yet been learned.
              </p>
            </div>

            <span className="text-xs sm:text-sm font-medium text-muted-foreground shrink-0">
              {newMeanings.length === 1 ? "1 meaning ready" : `${newMeanings.length} meanings ready`}
            </span>
          </div>

          {/* Edge cases */}
          {savedWords.length === 0 ? (
            /* 0 saved words */
            <div className="rounded-lg border border-border p-8 text-center space-y-3">
              <p className="text-base font-medium text-foreground">
                You don&apos;t have any words ready to learn yet.
              </p>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Explore the dictionary, understand how words are used, and choose specific meanings to add to My Words.
              </p>
              <div className="pt-2">
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 rounded-md border border-border bg-white px-4 py-2 text-sm font-medium text-foreground hover:bg-muted transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Go to Dictionary</span>
                </Link>
              </div>
            </div>
          ) : newMeanings.length === 0 ? (
            /* All saved words have completed initial learn */
            <div className="rounded-lg border border-border p-6 text-center space-y-2">
              <p className="text-sm font-medium text-foreground">
                All saved meanings have completed initial learning.
              </p>
              <p className="text-xs text-muted-foreground">
                Practice and Review modules will be available in future phases to strengthen recall and retention.
              </p>
              <div className="pt-2 flex justify-center gap-3">
                <Link
                  href="/my-words"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground border border-border rounded-md px-3 py-1.5 hover:bg-muted transition-colors"
                >
                  View My Words
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground border border-border rounded-md px-3 py-1.5 hover:bg-muted transition-colors"
                >
                  Explore Dictionary
                </Link>
              </div>
            </div>
          ) : (
            /* 1, 2-4, or 5+ meanings ready */
            <div className="space-y-4">
              <div className="divide-y divide-border/70 border border-border rounded-lg bg-white overflow-hidden">
                {newMeanings.map((item) => (
                  <div key={item.id} className="p-4 space-y-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-semibold text-foreground text-sm sm:text-base">
                        {item.word}
                      </span>
                      <span className="text-xs text-muted-foreground italic">
                        · {item.partOfSpeech}
                      </span>
                      <span className="ml-auto inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium border border-border bg-muted/40 text-muted-foreground">
                        NEW
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-foreground/90 line-clamp-2 leading-relaxed">
                      {item.definition}
                    </p>
                  </div>
                ))}
              </div>

              <div>
                <button
                  type="button"
                  onClick={handleStartSession}
                  className="inline-flex items-center gap-2 rounded-md bg-foreground px-5 py-2.5 text-sm font-medium text-background hover:bg-foreground/90 transition-colors cursor-pointer"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>
                    {newMeanings.length === 1
                      ? "Start learning"
                      : newMeanings.length >= 5
                      ? `Start learning session (4 of ${newMeanings.length} meanings)`
                      : `Start mini learning session (${newMeanings.length} meanings)`}
                  </span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* SECTION 2: PRACTICE (FUTURE PLACEHOLDER) */}
        <section aria-labelledby="practice-heading" className="pt-6 border-t border-border space-y-2 opacity-70">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-muted-foreground" />
              <h2 id="practice-heading" className="text-base font-medium text-foreground">
                Practice
              </h2>
            </div>
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground border border-border px-2 py-0.5 rounded">
              Future phase
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Build active vocabulary evidence through recall, context retrieval, collocations, and independent use.
          </p>
        </section>

        {/* SECTION 3: REVIEW DUE (FUTURE PLACEHOLDER) */}
        <section aria-labelledby="review-heading" className="pt-6 border-t border-border space-y-2 opacity-70">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <h2 id="review-heading" className="text-base font-medium text-foreground">
                Review due
              </h2>
            </div>
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground border border-border px-2 py-0.5 rounded">
              Future phase
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Test delayed retrieval after time has passed to reinforce long-term memory retention.
          </p>
        </section>

        {/* IN-PROGRESS SUMMARY (IF WORDS ARE IN LEARNING STATUS) */}
        {learningMeanings.length > 0 && (
          <section aria-label="Meanings currently being learned" className="pt-6 border-t border-border space-y-3">
            <div className="flex items-baseline justify-between text-xs text-muted-foreground">
              <span className="font-medium uppercase tracking-wider">
                Currently Learning ({learningMeanings.length})
              </span>
              <span>Ready for future practice</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {learningMeanings.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-white px-2.5 py-1 text-xs text-foreground"
                >
                  <span className="font-medium">{item.word}</span>
                  <span className="text-muted-foreground italic text-[11px]">· {item.partOfSpeech}</span>
                </span>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

