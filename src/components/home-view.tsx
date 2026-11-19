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
      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-8 sm:py-12">
        <section className="space-y-4">
          <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_12rem] sm:items-end sm:gap-8">
            <h1 className="max-w-[20ch] text-page-title font-semibold tracking-tight sm:text-4xl">
              Understand the words you <mark className="bg-primary-subtle px-1 text-primary">meet</mark>
            </h1>
            <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 border-l-2 border-primary/40 pl-3 sm:block sm:space-y-1 sm:pb-1 sm:pl-4">
              <dt className="text-control font-medium">meet <span className="font-normal italic text-muted-foreground">verb</span></dt>
              <dd className="text-support text-text-secondary">to encounter or come across something</dd>
            </dl>
          </div>
          <p className="max-w-xl text-support text-muted-foreground">Build your vocabulary for IELTS through reading and clear English definitions. Save the meanings you need and practise them over time.</p>
        </section>
        <section aria-labelledby="home-start" className="mt-6 space-y-4 rounded-lg border border-border bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <h2 id="home-start" className="text-lg font-semibold">{language === "VI" ? "Mới dùng? Bắt đầu với một nghĩa." : "New here? Start with one meaning."}</h2>
            <button type="button" onClick={() => setLanguage(language === "VI" ? "EN" : "VI")} className="min-h-11 text-support text-primary underline">{language === "VI" ? "Guide in English" : "Hướng dẫn tiếng Việt"}</button>
          </div>
          <ol className="list-decimal space-y-2 pl-5 text-support">
            <li>{language === "VI" ? "Tra một từ, hoặc mở bài đọc rồi chạm vào từ muốn tìm hiểu." : "Look up a word, or open a reading and tap a word."}</li>
            <li>{language === "VI" ? "Đọc các nghĩa và ví dụ. Bấm Add cạnh đúng nghĩa bạn muốn học." : "Read the meanings and examples. Select Add beside the meaning you want to learn."}</li>
            <li>{language === "VI" ? "Mở My Words → Practice để luyện nhớ lại. Chỉ cần lưu một nghĩa là bắt đầu được." : "Open My Words → Practice to recall what you saved. One meaning is enough to start."}</li>
          </ol>
          <div className="flex flex-wrap gap-3">
            <Link href="/dictionary?word=substantial" className="inline-flex min-h-12 items-center justify-center rounded-md bg-primary px-4 text-control font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">{language === "VI" ? "Thử tra “substantial”" : "Try looking up “substantial”"}</Link>
            <Link href="/reading" className="inline-flex min-h-12 items-center justify-center rounded-md border border-border px-4 text-control font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">{language === "VI" ? "Bắt đầu bằng bài đọc" : "Start with a reading"}</Link>
          </div>
          <p className="text-support text-muted-foreground">{language === "VI" ? "Không cần đăng nhập để thử. Tra từ chưa tự lưu; bạn chọn nghĩa cần học." : "Try without signing in. Looking up a word does not save it; you choose what to learn."}</p>
          <Link href="/my-words" className="inline-flex min-h-11 items-center text-support text-primary underline">{language === "VI" ? "Đã lưu từ? Mở My Words để học tiếp" : "Already saved something? Continue in My Words"}</Link>
        </section>
        <section aria-labelledby="home-lookup" className="mt-6 space-y-3 sm:mt-8">
          <h2 id="home-lookup" className="text-lg font-semibold text-foreground">Look up a word</h2>
          <SearchBar />
        </section>
        <section aria-labelledby="home-reading" className="mt-10 border-t border-border pt-7 sm:mt-12 sm:pt-8">
          <div className="mb-2 flex items-center justify-between gap-4">
            <h2 id="home-reading" className="text-lg font-semibold text-foreground">Learn from Reading</h2>
            <Link href="/reading" className="inline-flex min-h-11 shrink-0 items-center text-control font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">View all →</Link>
          </div>
          <div className="divide-y divide-border">
            {readingPassages.slice(0, 3).map((passage) => (
              <Link key={passage.slug} href={`/reading/${passage.slug}`} className="group flex items-center gap-4 py-5 transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                <div className="grid flex-1 gap-1.5 sm:grid-cols-[10rem_1fr] sm:items-center sm:gap-6">
                  <p className="text-body font-semibold text-foreground group-hover:text-primary">{passage.title}</p>
                  <p className="text-metadata text-muted-foreground sm:order-first"><span className="sm:block">{passage.topic}</span><span className="sm:hidden"> · </span><span className="sm:block">{passage.type}</span></p>
                </div>
                <span aria-hidden="true" className="shrink-0 text-primary">→</span>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
