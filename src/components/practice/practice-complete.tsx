import Link from "next/link";
import { LanguageMode } from "@/types/dictionary";
import { Navbar } from "@/components/navbar";
import { ACTIVE_POOL_SIZE } from "@/data/practice-session";

interface PracticeCompleteProps {
  language: LanguageMode;
  onLanguageChange: (language: LanguageMode) => void;
  meaningCount: number;
  needsFuturePracticeCount: number;
  remainingCount: number;
  onPracticeAgain: () => void;
}

export function PracticeComplete({
  language,
  onLanguageChange,
  meaningCount,
  needsFuturePracticeCount,
  remainingCount,
  onPracticeAgain,
}: PracticeCompleteProps) {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Navbar language={language} onLanguageChange={onLanguageChange} />

      <main className="flex flex-1 w-full items-center">
        <section className="mx-auto w-full max-w-3xl space-y-7 px-4 py-10 sm:px-6 sm:py-14">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success-subtle text-xl font-semibold text-success">
            <span aria-hidden="true">✓</span>
          </div>
          <h1 className="text-page-title font-semibold tracking-tight text-foreground">
            Round complete
          </h1>
          <div className="space-y-2 text-body text-muted-foreground">
            <p className="text-foreground">
              {meaningCount} {meaningCount === 1 ? "meaning" : "meanings"}{" "}
              practiced
            </p>
            {needsFuturePracticeCount > 0 && (
              <p className="text-support">
                {needsFuturePracticeCount}{" "}
                {needsFuturePracticeCount === 1 ? "meaning" : "meanings"} to revisit
              </p>
            )}
            <p className="text-support">
              A good place to stop. Come back later to see what you remember.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={onPracticeAgain}
              className="inline-flex min-h-12 items-center rounded-md bg-primary px-6 text-control font-semibold text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 motion-reduce:transition-none"
            >
              {remainingCount > 0
                ? `Practice next ${Math.min(remainingCount, ACTIVE_POOL_SIZE)} ${remainingCount === 1 ? "meaning" : "meanings"}`
                : "Extra practice"}
            </button>
            <Link
              href="/my-words"
              className="inline-flex min-h-12 items-center rounded-md border border-border bg-surface-control px-5 text-control font-medium text-foreground transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 motion-reduce:transition-none"
            >
              Back to My Words
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
