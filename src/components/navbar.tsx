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
      <div className="mx-auto flex max-w-4xl flex-col gap-2 px-4 py-2 sm:h-14 sm:flex-row sm:items-center sm:justify-between sm:gap-0 sm:py-0 sm:px-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="text-xl font-semibold tracking-tight text-foreground"
          >
            Wordly
          </Link>
          <div className="flex items-center gap-2 sm:hidden">
            <LanguageToggle
              language={language}
              onLanguageChange={onLanguageChange}
            />
            <SignInButton />
          </div>
        </div>

        <div className="flex items-center justify-between sm:gap-8">
          <nav
            className="flex items-center gap-4 text-sm sm:gap-6"
            aria-label="Main Navigation"
          >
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

        <div className="hidden items-center gap-3 sm:flex sm:gap-4">
          <LanguageToggle
            language={language}
            onLanguageChange={onLanguageChange}
          />
          <SignInButton />
        </div>
      </div>
    </header>
  );
}

function LanguageToggle({
  language,
  onLanguageChange,
}: NavbarProps) {
  return (
    <div
      className="inline-flex items-center rounded border border-border/80 p-0.5 text-xs"
      role="group"
      aria-label="Language selection"
    >
      {(["EN", "VI"] as const).map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onLanguageChange(option)}
          className={`rounded px-2 py-0.5 transition-colors ${
            language === option
              ? "bg-foreground text-background font-medium"
              : "text-muted-foreground hover:text-foreground"
          }`}
          aria-pressed={language === option}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function SignInButton() {
  return (
    <button
      type="button"
      className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors px-2 py-1"
    >
      Sign in
    </button>
  );
}
