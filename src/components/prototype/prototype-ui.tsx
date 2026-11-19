"use client";

import { ArrowLeft, Check, Plus } from "lucide-react";
import { LanguageToggle, Navbar } from "@/components/navbar";
import { shortDefinition } from "@/lib/reading/session";
import { splitAtSpan, type WordSpan } from "@/lib/reading/sentence";

export type Language = "EN" | "VI";

/** Reading's page header: the normal product navigation. */
export function PrototypeHeader({ language, setLanguage }: { language: Language; setLanguage: (l: Language) => void }) {
  return <Navbar language={language} onLanguageChange={setLanguage} />;
}

export function LearningShell({ label, current, total, language, setLanguage, onBack, children }: { label: string; current: number; total: number; language: Language; setLanguage: (l: Language) => void; onBack: () => void; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex min-h-14 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <button onClick={onBack} className="inline-flex min-h-11 items-center gap-2 text-control font-medium text-muted-foreground hover:text-foreground"><ArrowLeft size={17} /> {label}</button>
          <div className="flex items-center gap-3">
            <span className="text-metadata text-muted-foreground">{current} of {total}</span>
            <LanguageToggle language={language} onLanguageChange={setLanguage} />
          </div>
        </div>
        <div className="h-1 bg-primary-subtle"><div className="h-full bg-primary" style={{ width: `${(current / total) * 100}%` }} /></div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">{children}</main>
    </div>
  );
}

export function PrimaryButton({ children, onClick, disabled = false, type = "button" }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean; type?: "button" | "submit" }) {
  return <button type={type} onClick={onClick} disabled={disabled} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 text-control font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">{children}</button>;
}

export function Choice({ text, state, onClick }: { text: string; state: "idle" | "correct" | "wrong"; onClick: () => void }) {
  const style = state === "correct" ? "border-success bg-success-subtle" : state === "wrong" ? "border-danger bg-danger-subtle" : "border-border bg-surface hover:border-border-strong";
  return <button onClick={onClick} className={`min-h-14 rounded-lg border px-4 py-3 text-left text-answer ${style}`}>{text}</button>;
}

export function AddButton({ saved, label, onClick, className }: { saved: boolean; label: string; onClick: () => void; className: string }) {
  return <button data-guide-add onClick={onClick} disabled={saved} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-primary px-4 text-control font-semibold text-primary hover:bg-primary-subtle disabled:border-border disabled:bg-surface-subtle disabled:text-muted-foreground ${className}`}>{saved ? <><Check size={17} /> Saved</> : <><Plus size={17} /> {label}</>}</button>;
}

/** A Reading sentence with the clicked word or phrase made clear. */
export function HighlightedSentence({ sentence, span, className }: { sentence: string; span: WordSpan; className: string }) {
  const { before, hit, after } = splitAtSpan(sentence, span);
  return <p className={className}>{before}<mark className="rounded-sm bg-primary-subtle px-0.5 font-semibold text-foreground">{hit}</mark>{after}</p>;
}

/** English stays primary learning content; Vietnamese is optional support beneath it. */
export function MeaningLines({ definition, definitionVi, gloss, language, size }: { definition: string; definitionVi?: string; /** A controlled short gloss for the same exact sense, shown instead of the trimmed definition. */ gloss?: string; language: Language; size: "panel" | "page" }) {
  const lead = size === "page" ? "text-xl leading-8" : "leading-7";
  const english = gloss ?? shortDefinition(definition);
  return (
    <>
      <p className={lead}>{english}</p>
      {language === "VI" && definitionVi && <p lang="vi" className="mt-1 text-support text-vi">{definitionVi}</p>}
    </>
  );
}
