"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LanguageMode } from "@/types/dictionary";

interface NavbarProps {
  language: LanguageMode;
  onLanguageChange: (lang: LanguageMode) => void;
}

export function Navbar({ language, onLanguageChange }: NavbarProps) {
  const pathname = usePathname();

  const isDictionaryActive = pathname === "/";
  const isMyWordsActive = pathname === "/my-words";
  const isLearnActive = pathname === "/learn";

  return (
    <header className="sticky top-0 z-10 w-full border-b border-border bg-white">
      <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6 sm:gap-8">
          <Link
            href="/"
            className="text-xl font-semibold tracking-tight text-foreground"
          >
            Wordly
          </Link>
          <nav className="flex items-center gap-4 sm:gap-6 text-sm" aria-label="Main Navigation">
            <Link
              href="/"
              className={`py-4 -mb-[1px] transition-colors ${
                isDictionaryActive
                  ? "font-semibold text-foreground border-b-2 border-foreground"
                  : "font-medium text-muted-foreground hover:text-foreground"
              }`}
              aria-current={isDictionaryActive ? "page" : undefined}
            >
              Dictionary
            </Link>
            <Link
              href="/my-words"
              className={`py-4 -mb-[1px] transition-colors ${
                isMyWordsActive
                  ? "font-semibold text-foreground border-b-2 border-foreground"
                  : "font-medium text-muted-foreground hover:text-foreground"
              }`}
              aria-current={isMyWordsActive ? "page" : undefined}
            >
              My Words
            </Link>
            <Link
              href="/learn"
              className={`py-4 -mb-[1px] transition-colors ${
                isLearnActive
                  ? "font-semibold text-foreground border-b-2 border-foreground"
                  : "font-medium text-muted-foreground hover:text-foreground"
              }`}
              aria-current={isLearnActive ? "page" : undefined}
            >
              Learn
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          {/* Simple, lightweight EN / VI control */}
          <div
            className="inline-flex items-center rounded border border-border/80 p-0.5 text-xs"
            role="group"
            aria-label="Language selection"
          >
            <button
              type="button"
              onClick={() => onLanguageChange("EN")}
              className={`rounded px-2 py-0.5 transition-colors ${
                language === "EN"
                  ? "bg-foreground text-background font-medium"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              aria-pressed={language === "EN"}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange("VI")}
              className={`rounded px-2 py-0.5 transition-colors ${
                language === "VI"
                  ? "bg-foreground text-background font-medium"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              aria-pressed={language === "VI"}
            >
              VI
            </button>
          </div>

          <button
            type="button"
            className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors px-2 py-1"
          >
            Sign in
          </button>
        </div>
      </div>
    </header>
  );
}
