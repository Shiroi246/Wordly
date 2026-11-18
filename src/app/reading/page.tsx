"use client";

import Link from "next/link";
import { Navbar } from "@/components/navbar";
import { useLanguage } from "@/components/language-provider";
import { readingPassages } from "@/data/reading-passages";
import { PersonalReadings } from "@/components/personal-readings";

export default function ReadingLibraryPage() {
  const { language, setLanguage } = useLanguage();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar language={language} onLanguageChange={setLanguage} />
      <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Reading</h1>
        <p className="mt-3 max-w-2xl text-support text-muted-foreground">Learn vocabulary from short IELTS-style readings. Tap any word to check its meaning in context.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {readingPassages.map((passage) => (
            <Link key={passage.slug} href={`/reading/${passage.slug}`} className="rounded-xl border border-border bg-surface p-5 transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
              <p className="text-metadata text-muted-foreground">{passage.type} · {passage.topic}</p>
              <h2 className="mt-2 text-lg font-semibold">{passage.title}</h2>
              <p className="mt-4 text-control font-medium text-primary">Start reading →</p>
            </Link>
          ))}
        </div>
        <PersonalReadings />
      </main>
    </div>
  );
}
