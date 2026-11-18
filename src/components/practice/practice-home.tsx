import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { LanguageMode, SavedWordItem } from "@/types/dictionary";
import { ACTIVE_POOL_SIZE } from "@/data/practice-session";
import { isReviewReady, nextReviewDate } from "@/lib/review-schedule";
import { useReviewClock } from "@/components/use-review-clock";

interface PracticeHomeProps {
  language: LanguageMode;
  onLanguageChange: (language: LanguageMode) => void;
  savedMeanings: SavedWordItem[];
  onStart: () => void;
}

export function PracticeHome({
  language,
  onLanguageChange,
  savedMeanings,
  onStart,
}: PracticeHomeProps) {
  const now = useReviewClock();
  const readyCount = savedMeanings.filter(item => isReviewReady(item, now)).length;
  const nextDate = nextReviewDate(savedMeanings);
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Navbar language={language} onLanguageChange={onLanguageChange} />

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-8 sm:py-12">
        <section className="space-y-5">
          <h1 className="text-page-title font-semibold tracking-tight text-foreground">
            Practice
          </h1>

          {savedMeanings.length === 0 ? (
            <div className="space-y-4">
              <p className="text-body text-foreground">
                Save a meaning to start Practice.
              </p>
              <Link
                href="/reading"
                className="inline-flex min-h-12 items-center gap-2 rounded-md border border-border bg-surface-control px-5 text-control font-medium text-foreground transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Go to Reading
              </Link>
            </div>
          ) : (
            <div className="space-y-5">
              <p className="text-support text-muted-foreground">
                {readyCount > 0
                  ? `${readyCount} ${readyCount === 1 ? "meaning is" : "meanings are"} ready. Up to ${ACTIVE_POOL_SIZE} in each round.`
                  : `You're up to date.${nextDate ? ` Next review: ${new Date(nextDate).toLocaleString(language === "VI" ? "vi-VN" : "en-GB", { dateStyle: "medium", timeStyle: "short" })}.` : ""}`}
              </p>
              <button
                type="button"
                onClick={onStart}
                className="inline-flex min-h-12 items-center rounded-md bg-primary px-5 text-control font-medium text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                {readyCount > 0 ? "Start practice" : "Extra practice"}
              </button>
              {process.env.NEXT_PUBLIC_WORDLY_TEST_FIRST === "1" && <div><Link href="/practice/test-first" className="inline-flex min-h-12 items-center text-primary underline">Try multiple choice + your own words</Link></div>}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
