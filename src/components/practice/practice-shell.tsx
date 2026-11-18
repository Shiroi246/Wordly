import { ReactNode, useEffect, useRef, useState } from "react";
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

  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const exitButtonRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const restoreExitFocus = () => {
    requestAnimationFrame(() => exitButtonRef.current?.focus());
  };

  const closeExitConfirm = () => {
    setExitConfirmOpen(false);
    restoreExitFocus();
  };

  useEffect(() => {
    if (!exitConfirmOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setExitConfirmOpen(false);
        restoreExitFocus();
        return;
      }

      if (event.key !== "Tab") return;

      const dialog = dialogRef.current;
      if (!dialog) return;

      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => !element.hasAttribute("disabled"));

      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !dialog.contains(active)) {
          event.preventDefault();
          last.focus();
        }
        return;
      }

      if (active === last || !dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [exitConfirmOpen]);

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
              ref={exitButtonRef}
              onClick={() => setExitConfirmOpen(true)}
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
      {exitConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/20 px-4"
          onClick={closeExitConfirm}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="exit-practice-title"
            aria-describedby="exit-practice-desc"
            className="w-full max-w-sm rounded-xl border border-border bg-surface p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="exit-practice-title"
              className="text-section-heading font-semibold"
            >
              Leave practice?
            </h2>
            <p
              id="exit-practice-desc"
              className="mt-2 text-support text-muted-foreground"
            >
              Your completed answers are saved. You can start a new round when you return.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                autoFocus
                onClick={() => setExitConfirmOpen(false)}
                className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-control font-medium text-white transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                Keep practicing
              </button>
              <button
                type="button"
                onClick={() => {
                  setExitConfirmOpen(false);
                  onExit();
                }}
                className="inline-flex min-h-11 items-center rounded-md border border-danger/40 px-4 text-control font-medium text-danger transition-colors hover:bg-danger-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
              >
                Leave practice
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
