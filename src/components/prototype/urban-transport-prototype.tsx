"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { saveWord } from "@/lib/guest-storage";
import { paragraphs, urbanWords } from "@/data/urban-transport";
import { WORD_PATTERN, sentenceWords, splitSentences, type ReadingSense } from "@/lib/reading/context-sense";
import { findPhrase, findPhraseSpans } from "@/lib/reading/phrases";
import { recordMisses } from "@/lib/reading/misses";
import { planDay2, planPractice, type TaskResult } from "@/lib/reading/practice";
import { shortDefinition, clickedForm, type SessionMeaning } from "@/lib/reading/session";
import { PracticeComplete, PracticeStep, ReadingFinished, UnderstandStep } from "./learning-stages";
import { PrimaryButton, PrototypeHeader } from "./prototype-ui";
import { ContextPanel, type LookupUnit } from "./reading-panel";
import { useContextualSense, type WordSelection } from "./use-contextual-sense";

type Step = "read" | "finished" | "select" | "understand" | "practice" | "done" | "day2" | "day2-done";

export function UrbanTransportPrototype() {
  const { language, setLanguage } = useLanguage();
  const [step, setStep] = useState<Step>("read");
  const [selection, setSelection] = useState<WordSelection | null>(null);
  // Only meanings saved from this Reading enter this session; My Words is never read back in.
  const [savedItems, setSavedItems] = useState<SessionMeaning[]>([]);
  const [active, setActive] = useState<string[]>([]);
  const [results, setResults] = useState<TaskResult[]>([]);
  const [day2Results, setDay2Results] = useState<TaskResult[]>([]);

  const savedIds = useMemo(() => savedItems.map((item) => item.id), [savedItems]);
  const activeMeanings = useMemo(() => savedItems.filter((item) => active.includes(item.id)), [savedItems, active]);
  const tasks = useMemo(() => planPractice(activeMeanings), [activeMeanings]);
  const day2Tasks = useMemo(() => planDay2(activeMeanings), [activeMeanings]);

  // Target words ship with curated meanings; phrases are a small controlled list; anything else goes through the dictionary.
  const phrase = selection?.phraseId ? findPhrase(selection.phraseId) ?? null : null;
  const curatedWord = selection && !phrase ? urbanWords.find((item) => item.word === selection.surface || `${item.word}s` === selection.surface) ?? null : null;
  const lookup = useContextualSense(phrase || curatedWord ? null : selection);

  let unit: LookupUnit | null = null;
  if (phrase) {
    unit = { sense: { id: phrase.id, lemma: phrase.text, partOfSpeech: "phrase", definition: phrase.definition, definitionVi: phrase.definitionVi }, alternatives: [], usage: phrase.usage };
  } else if (curatedWord) {
    unit = {
      sense: { id: curatedWord.id, lemma: curatedWord.word, partOfSpeech: curatedWord.partOfSpeech, definition: curatedWord.definition, definitionVi: curatedWord.definitionVi },
      alternatives: [],
      usage: curatedWord.usage,
    };
  } else if (lookup.outcome?.status === "resolved") {
    unit = { sense: lookup.outcome.primary, alternatives: lookup.outcome.alternatives };
  }
  const uncertainCandidates = lookup.outcome?.status === "uncertain" ? lookup.outcome.candidates : [];

  const addMeaning = (chosenSense?: ReadingSense, chosenAlternatives?: ReadingSense[]) => {
    if (!selection) return;
    const sense = chosenSense ?? unit?.sense;
    const alternatives = chosenAlternatives ?? unit?.alternatives ?? [];
    if (!sense || savedIds.includes(sense.id)) return;
    const meaning: SessionMeaning = {
      id: sense.id,
      word: sense.lemma,
      partOfSpeech: sense.partOfSpeech,
      definition: sense.definition,
      definitionVi: sense.definitionVi,
      sentence: selection.sentence,
      span: selection.span,
      usage: unit?.usage,
      otherSenses: alternatives.map((other) => ({ id: other.id, definition: other.definition, partOfSpeech: other.partOfSpeech })),
    };
    setSavedItems((items) => [...items, meaning]);
    saveWord({ id: meaning.id, word: meaning.word, partOfSpeech: meaning.partOfSpeech, definition: meaning.definition, ...(meaning.definitionVi ? { definitionVi: meaning.definitionVi } : {}), example: meaning.sentence, dateAdded: new Date().toISOString(), sourceWord: clickedForm(meaning) });
  };

  const pickWord = (wordIndex: number) => {
    if (!selection) return;
    const word = sentenceWords(selection.sentence)[wordIndex];
    if (word) setSelection({ surface: word.toLowerCase(), sentence: selection.sentence, wordIndex, span: [wordIndex, wordIndex] });
  };

  const beginSelection = () => {
    setActive(savedIds);
    setStep("select");
  };

  const toggleActive = (id: string) => setActive((items) => items.includes(id) ? items.filter((x) => x !== id) : [...items, id]);

  const shell = { language, setLanguage };

  if (step === "finished") return <ReadingFinished {...shell} onReadAgain={() => { setSelection(null); setStep("read"); }} />;
  const startOver = () => { setSavedItems([]); setSelection(null); setActive([]); setResults([]); setDay2Results([]); setStep("read"); };
  if (step === "day2-done") return <PracticeComplete eyebrow="Day 2 Review" meanings={activeMeanings} results={day2Results} {...shell} onBackToReading={startOver} />;
  if (step === "day2" && day2Tasks.length) return <PracticeStep label="Day 2 Review" tasks={day2Tasks} {...shell} onBack={() => setStep("done")} onDone={(finished) => { recordMisses(finished); setDay2Results(finished); setStep("day2-done"); }} />;
  if (step === "done") return <PracticeComplete meanings={activeMeanings} results={results} {...shell} onBackToReading={startOver} onStartDay2={() => setStep("day2")} />;
  if (step === "understand" && activeMeanings.length) return <UnderstandStep meanings={activeMeanings} {...shell} onBack={() => setStep("select")} onDone={() => setStep("practice")} />;
  if (step === "practice" && tasks.length) return <PracticeStep tasks={tasks} {...shell} onBack={() => setStep("understand")} onDone={(finished) => { recordMisses(finished); setResults(finished); setStep("done"); }} />;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PrototypeHeader {...shell} />
      {step === "read" ? (
        <main className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:py-12">
          <article className="rounded-xl border border-border bg-surface p-6 sm:p-9">
            <div className="flex flex-wrap items-center gap-2 text-metadata text-muted-foreground"><span className="rounded-full bg-primary-subtle px-2.5 py-1 font-semibold text-primary">IELTS Reading</span><span>Urban Transport</span><span>•</span><span>~3 min</span></div>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">Rethinking urban transport</h1>
            <p className="mt-3 max-w-2xl text-support text-muted-foreground">Read naturally. Tap a word when you want to check it.</p>
            <div className="prototype-reading mt-8 space-y-5 text-[1.08rem] leading-8">{paragraphs.map((paragraph, pIndex) => <ClickableParagraph key={pIndex} text={paragraph} onWord={setSelection} />)}</div>
            <div className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
              <p className="text-support text-muted-foreground">{savedItems.length} {savedItems.length === 1 ? "meaning" : "meanings"} saved from this reading</p>
              <PrimaryButton onClick={savedItems.length === 0 ? () => { setSelection(null); setStep("finished"); } : beginSelection}>{savedItems.length === 0 ? "Finish reading" : "Continue"} <ArrowRight size={17} /></PrimaryButton>
            </div>
          </article>
          <aside className="lg:sticky lg:top-8 lg:self-start">
            {selection ? <ContextPanel key={`${selection.surface}|${selection.wordIndex}|${selection.sentence}`} selection={selection} unit={unit} uncertainCandidates={uncertainCandidates} loading={lookup.loading} savedIds={savedIds} language={language} onAdd={addMeaning} onPickWord={pickWord} onClose={() => setSelection(null)} /> : (
              <p className="text-support text-muted-foreground">Tap any word to check its meaning.</p>
            )}
          </aside>
        </main>
      ) : (
        <Selection pool={savedItems} active={active} onToggle={toggleActive} onBack={() => setStep("read")} onContinue={() => setStep("understand")} />
      )}
    </div>
  );
}

function ClickableParagraph({ text, onWord }: { text: string; onWord: (selection: WordSelection) => void }) {
  return <p>{splitSentences(text).map((sentence, sIndex) => {
    let wordIndex = -1;
    const trimmed = sentence.trim();
    // Phrases are only resolved on click; nothing is marked in the text.
    const phrases = findPhraseSpans(sentenceWords(trimmed));
    const parts = sentence.split(new RegExp(`(${WORD_PATTERN.source})`, "g"));
    return <span key={sIndex}>{parts.map((part, index) => {
      if (index % 2 === 0) {
        // Punctuation right after a word is rendered with that word (below).
        const attached = index > 0 ? /^\S*/.exec(part)![0].length : 0;
        return <span key={index}>{part.slice(attached)}</span>;
      }
      const trailing = /^\S*/.exec(parts[index + 1] ?? "")![0];
      const position = ++wordIndex;
      const click = () => {
        const unit = phrases.find(({ span }) => position >= span[0] && position <= span[1]);
        if (unit) onWord({ surface: unit.phrase.text, sentence: trimmed, wordIndex: unit.span[0], span: unit.span, phraseId: unit.phrase.id });
        else onWord({ surface: part.toLowerCase(), sentence: trimmed, wordIndex: position, span: [position, position] });
      };
      // Buttons are atomic inline boxes, so keep trailing punctuation in the same no-wrap unit as its word.
      return <span key={index} className="whitespace-nowrap"><button type="button" onClick={click} className="rounded-sm text-left hover:bg-primary-subtle hover:text-primary focus-visible:bg-primary-subtle focus-visible:outline-none">{part}</button>{trailing}</span>;
    })}</span>;
  })}</p>;
}

function Selection({ pool, active, onToggle, onBack, onContinue }: { pool: SessionMeaning[]; active: string[]; onToggle: (id: string) => void; onBack: () => void; onContinue: () => void }) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <button onClick={onBack} className="inline-flex min-h-11 items-center gap-2 text-control font-medium text-muted-foreground hover:text-foreground"><ArrowLeft size={17} /> Back to reading</button>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight">Choose what to learn now</h1>
      <p className="mt-3 text-body text-muted-foreground">These are the meanings you saved from this reading. Choose as many as you want to practice now.</p>
      <div className="mt-8 grid gap-3">
        {pool.map((item) => {
          const selected = active.includes(item.id);
          return (
            <button key={item.id} onClick={() => onToggle(item.id)} className={`flex min-h-20 items-center justify-between gap-4 rounded-xl border p-4 text-left ${selected ? "border-primary bg-primary-subtle" : "border-border bg-surface hover:border-border-strong"}`}>
              <div><p className="font-semibold capitalize">{item.word} <span className="ml-1 text-metadata font-normal italic text-muted-foreground">{item.partOfSpeech}</span></p><p className="mt-1 text-support text-muted-foreground">{shortDefinition(item.definition)}</p></div>
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${selected ? "border-primary bg-primary text-white" : "border-border-strong"}`}>{selected && <Check size={15} />}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-8 flex items-center justify-between gap-4">
        <p className="text-support text-muted-foreground">{active.length} selected</p>
        <PrimaryButton onClick={onContinue} disabled={active.length === 0}>Start learning <ArrowRight size={17} /></PrimaryButton>
      </div>
    </main>
  );
}
