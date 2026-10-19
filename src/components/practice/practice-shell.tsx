import { ReactNode } from "react";
import { LanguageMode } from "@/types/dictionary";
import { LanguageToggle } from "@/components/navbar";

interface PracticeShellProps {
  language: LanguageMode;
  onLanguageChange: (language: LanguageMode) => void;
  meaningsLeft: number;
  totalMeanings: number;
  clearedMeanings: number;
  onExit: () => void;
  children: ReactNode;
}

export function PracticeShell({
  language,
  onLanguageChange,
  meaningsLeft,
  totalMeanings,
  clearedMeanings,
  onExit,
  children,
}: PracticeShellProps) {
  const progress = totalMeanings
    ? Math.min(100, (clearedMeanings / totalMeanings) * 100)
    : 0;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex min-h-14 max-w-3xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-1 sm:px-6">
          <p className="text-control font-semibold tracking-tight">Wordly</p>
          <div className="flex items-center gap-2">
            <span
              className="text-metadata font-medium text-muted-foreground"
              aria-label={`${meaningsLeft} ${
                meaningsLeft === 1 ? "meaning" : "meanings"
              } left`}
              aria-live="polite"
            >
              {meaningsLeft} {meaningsLeft === 1 ? "meaning" : "meanings"} left
            </span>
            <LanguageToggle
              language={language}
              onLanguageChange={onLanguageChange}
            />
            <button
              type="button"
              onClick={onExit}
              className="inline-flex min-h-11 items-center rounded-md px-2 text-control font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Exit practice
            </button>
          </div>
        </div>
      </header>

      <div
        className="h-1 w-full bg-primary-subtle"
        role="progressbar"
        aria-label="Practice progress"
        aria-valuemin={0}
        aria-valuemax={totalMeanings}
        aria-valuenow={clearedMeanings}
        aria-valuetext={`${clearedMeanings} of ${totalMeanings} meanings cleared`}
      >
        <div
          className="h-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${progress}%` }}
        />
      </div>

      <main className="mx-auto flex min-h-[calc(100svh-4.5rem)] w-full max-w-3xl flex-col px-4 py-8 sm:px-6 sm:py-12 lg:justify-center">
        <div className="practice-state-enter">{children}</div>
      </main>
    </div>
  );
}
