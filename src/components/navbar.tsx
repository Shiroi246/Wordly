"use client";

import Link from "next/link";
import { LanguageMode } from "@/types/dictionary";

interface NavbarProps {
  language: LanguageMode;
  onLanguageChange: (lang: LanguageMode) => void;
}

export function Navbar({ language, onLanguageChange }: NavbarProps) {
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
          <nav className="flex items-center gap-4 sm:gap-6 text-sm">
            <span
              className="font-semibold text-foreground border-b-2 border-foreground py-4 -mb-[1px]"
              aria-current="page"
            >
              Dictionary
            </span>
            <span
              className="font-medium text-muted-foreground/90 transition-colors hover:text-foreground cursor-pointer"
            >
              My Words
            </span>
            <span
              className="font-medium text-muted-foreground/90 transition-colors hover:text-foreground cursor-pointer"
            >
              Learn
            </span>
          </nav>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          <div
            className="inline-flex items-center rounded-md border border-border p-0.5 text-xs font-medium"
            role="group"
            aria-label="Language selection"
          >
            <button
              type="button"
              onClick={() => onLanguageChange("EN")}
              className={`rounded px-2 py-1 transition-colors ${
                language === "EN"
                  ? "bg-foreground text-background font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              aria-pressed={language === "EN"}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange("VI")}
              className={`rounded px-2 py-1 transition-colors ${
                language === "VI"
                  ? "bg-foreground text-background font-semibold"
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

