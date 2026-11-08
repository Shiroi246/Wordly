"use client";

import Link from "next/link";
import { Navbar } from "@/components/navbar";
import { SearchBar } from "@/components/dictionary/search-bar";
import { useLanguage } from "@/components/language-provider";
import { readingPassages } from "@/data/reading-passages";

export function HomeView() {
  const { language, setLanguage } = useLanguage();

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Navbar language={language} onLanguageChange={setLanguage} />
      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 sm:py-10 space-y-10">
        <section className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Learn the words you meet</h1>
          <p className="text-support text-muted-foreground">Check exact meanings, learn words in context, and practise them over time.</p>
        </section>
        <section aria-labelledby="home-lookup" className="space-y-3">
          <h2 id="home-lookup" className="text-lg font-semibold text-foreground">Look up a word</h2>
          <SearchBar />
        </section>
        <section aria-labelledby="home-reading" className="space-y-3">
          <div className="flex items-end justify-between gap-4">
            <h2 id="home-reading" className="text-lg font-semibold text-foreground">Learn from Reading</h2>
            <Link href="/reading" className="text-control font-medium text-primary hover:underline">View all →</Link>
          </div>
          <div className="grid gap-3">
            {readingPassages.slice(0, 3).map((passage) => (
              <Link key={passage.slug} href={`/reading/${passage.slug}`} className="block rounded-md border border-border bg-surface p-5 transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                <p className="text-metadata text-muted-foreground">{passage.type} · {passage.topic} · ~{passage.estimatedMinutes} min</p>
                <p className="mt-1 text-body font-semibold text-foreground">{passage.title}</p>
                <p className="mt-3 text-control font-medium text-primary">Start reading →</p>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
