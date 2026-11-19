"use client";

import Link from "next/link";
import { useAccount } from "@/components/account-provider";
import { useBillingDemo } from "@/components/billing-demo-provider";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { LanguageMode } from "@/types/dictionary";

export const LAST_DICTIONARY_KEY = "wordly:last-dictionary";

const subscribeNoop = () => () => {};
const readLastDictionary = () => {
  try {
    return window.sessionStorage.getItem(LAST_DICTIONARY_KEY) ?? "";
  } catch {
    return "";
  }
};

interface NavbarProps {
  language: LanguageMode;
  onLanguageChange: (lang: LanguageMode) => void;
}

export function Navbar({ language, onLanguageChange }: NavbarProps) {
  const demoEnabled = useBillingDemo();
  const pathname = usePathname();

  const isHomeActive = pathname === "/";
  const isDictionaryActive = pathname === "/dictionary";
  // Session-scoped: return to the most recently viewed Dictionary URL.
  const lastDictionary = useSyncExternalStore(
    subscribeNoop,
    readLastDictionary,
    () => "",
  );
  const dictionaryHref =
    isDictionaryActive || !lastDictionary.startsWith("?")
      ? "/dictionary"
      : `/dictionary${lastDictionary}`;
  const isReadingActive = pathname.startsWith("/reading");
  const isMyWordsActive = pathname === "/my-words";

  return (
    <header className="sticky top-0 z-10 w-full border-b border-border bg-surface">
      <div className="mx-auto flex max-w-4xl flex-col gap-2 px-4 py-2 sm:h-14 sm:flex-row sm:items-center sm:justify-between sm:gap-0 sm:py-0 sm:px-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            Wordly
          </Link>
          <div className="flex items-center gap-2 sm:hidden">
            {demoEnabled && <Link href="/plans" className={`inline-flex min-h-11 items-center px-2 text-control text-primary ${pathname === "/plans" ? "font-semibold underline underline-offset-4" : ""}`} aria-current={pathname === "/plans" ? "page" : undefined}>Plus</Link>}
            <AccountLink active={pathname === "/account"} />
            <LanguageToggle
              language={language}
              onLanguageChange={onLanguageChange}
            />
          </div>
        </div>

        <div className="flex items-center justify-between sm:gap-8">
          <nav
            className="flex items-center gap-4 text-control sm:gap-6"
            aria-label="Main Navigation"
          >
            <Link
              href="/"
              className={`py-4 -mb-[1px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                isHomeActive
                  ? "font-semibold text-primary border-b-2 border-primary"
                  : "font-medium text-muted-foreground hover:text-foreground"
              }`}
              aria-current={isHomeActive ? "page" : undefined}
            >
              Home
            </Link>
            <Link
              href="/reading"
              className={`py-4 -mb-[1px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                isReadingActive
                  ? "font-semibold text-primary border-b-2 border-primary"
                  : "font-medium text-muted-foreground hover:text-foreground"
              }`}
              aria-current={isReadingActive ? "page" : undefined}
            >
              Reading
            </Link>
            <Link
              href={dictionaryHref}
              className={`py-4 -mb-[1px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                isDictionaryActive
                  ? "font-semibold text-primary border-b-2 border-primary"
                  : "font-medium text-muted-foreground hover:text-foreground"
              }`}
              aria-current={isDictionaryActive ? "page" : undefined}
            >
              Dictionary
            </Link>
            <Link
              href="/my-words"
              className={`py-4 -mb-[1px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                isMyWordsActive
                  ? "font-semibold text-primary border-b-2 border-primary"
                  : "font-medium text-muted-foreground hover:text-foreground"
              }`}
              aria-current={isMyWordsActive ? "page" : undefined}
            >
              My Words
            </Link>
          </nav>
        </div>

        <div className="hidden items-center gap-3 sm:flex sm:gap-4">
            {demoEnabled && <Link href="/plans" className={`inline-flex min-h-11 items-center text-control text-primary ${pathname === "/plans" ? "font-semibold underline underline-offset-4" : ""}`} aria-current={pathname === "/plans" ? "page" : undefined}>Plus</Link>}
          <AccountLink active={pathname === "/account"} />
          <LanguageToggle
            language={language}
            onLanguageChange={onLanguageChange}
          />
        </div>
      </div>
    </header>
  );
}

function AccountLink({ active }: { active: boolean }) {
  const { user } = useAccount();
  return (
    <Link href="/account" aria-current={active ? "page" : undefined} className="inline-flex min-h-11 shrink-0 flex-col justify-center text-control text-primary">
      <span>{user ? "My account" : "Sign in"}</span>
      {user && <span className="text-xs text-muted-foreground">Signed in</span>}
    </Link>
  );
}

export function LanguageToggle({
  language,
  onLanguageChange,
}: NavbarProps) {
  return (
    <button
      type="button"
      onClick={() => onLanguageChange(language === "EN" ? "VI" : "EN")}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border/80 px-2 text-control font-medium transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      aria-label={`Vietnamese support ${language === "VI" ? "on" : "off"}`}
      aria-pressed={language === "VI"}
    >
      {language}
    </button>
  );
}
