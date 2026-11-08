"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { saveWord } from "@/lib/guest-storage";
import type { ReadingPassage } from "@/data/reading-passages";
import { WORD_PATTERN, splitSentences, type ReadingSense } from "@/lib/reading/context-sense";
import { lookupIntent } from "@/lib/reading/lookup-intent";
import { promotableUnit, promotedTarget } from "@/lib/reading/unit-promotion";
import { phraseSuggestions as suggestPhrases, type PhraseSuggestion } from "@/lib/reading/phrase-assist";
import { findPhrase } from "@/lib/reading/phrases";
import { recordMisses } from "@/lib/reading/misses";
import { planDay2, planPractice, type TaskResult } from "@/lib/reading/practice";
import { savedItemFor, sessionMeaningFor, shortDefinition, type SessionMeaning } from "@/lib/reading/session";
import { PracticeComplete, PracticeStep, ReadingFinished, UnderstandStep } from "./learning-stages";
import { PrimaryButton, PrototypeHeader } from "./prototype-ui";
import { ContextPanel, type LookupUnit } from "./reading-panel";
import { useContextualSense, type WordSelection } from "./use-contextual-sense";
import { useLexicalUnits } from "./use-lexical-units";

type Step = "read" | "finished" | "select" | "understand" | "practice" | "done" | "day2" | "day2-done";

export function ReadingSession({ passage }: { passage: ReadingPassage }) {
  const { language, setLanguage } = useLanguage();
  const [step, setStep] = useState<Step>("read");
  // What the learner clicked or selected. The unit actually looked up is `target`, derived below.
  const [selection, setSelection] = useState<WordSelection | null>(null);
  // The click for which the learner asked for the single word, so a larger unit is not promoted again.
  const [standaloneKey, setStandaloneKey] = useState<string | null>(null);
  const [recentAnchor, setRecentAnchor] = useState<string | null>(null);
  // Only meanings saved from this Reading enter this session; My Words is never read back in.
  const [savedItems, setSavedItems] = useState<SessionMeaning[]>([]);
  const [active, setActive] = useState<string[]>([]);
  const [results, setResults] = useState<TaskResult[]>([]);
  const [day2Results, setDay2Results] = useState<TaskResult[]>([]);

  const savedIds = useMemo(() => savedItems.map((item) => item.id), [savedItems]);
  const activeMeanings = useMemo(() => savedItems.filter((item) => active.includes(item.id)), [savedItems, active]);
  const tasks = useMemo(() => planPractice(activeMeanings), [activeMeanings]);
  const day2Tasks = useMemo(() => planDay2(activeMeanings), [activeMeanings]);

  const units = useLexicalUnits(selection);
  const selectionKey = selection ? `${selection.sentence}|${selection.wordIndex}` : null;
  const isClick = Boolean(selection && selection.span[0] === selection.span[1]);
  const keepStandalone = selectionKey !== null && selectionKey === standaloneKey;

  // Resolve the lexical unit before asking the learner to resolve a sense. A click only marks interest: when a
  // VERIFIED saveable unit (MW, or the approved Wiktionary fallback) spans the clicked word, it becomes the
  // lookup target. Discovery-only evidence (tier "mentioned") never promotes, and neither does adjacency.
  // The standalone word stays one tap away ("Just one word").
  const promoted = selection && isClick && !keepStandalone ? promotableUnit(units.units, selection.wordIndex) : undefined;
  const target: WordSelection | null = (selection && promoted ? promotedTarget(selection, promoted) : null) ?? selection;
  // Until discovery has answered, a plain click must not flash its standalone senses and then replace them.
  const waitingForUnits = Boolean(isClick && !keepStandalone && units.loading);

  // Target words ship with curated meanings; phrases are a small controlled list; anything else goes through the dictionary.
  const curatedPhrase = target?.phraseId ? findPhrase(target.phraseId) ?? null : null;
  const curatedWord = target && !curatedPhrase ? (passage.curatedWords ?? []).find((item) => item.word === target.surface || `${item.word}s` === target.surface) ?? null : null;
  // A dragged span MW or the fallback defines under another form ("taken place" -> "take place") is looked up by
  // that canonical form. The selection keeps the surface as written; the canonical form is only the query.
  const isSpan = Boolean(target && target.span[0] !== target.span[1]);
  const exactUnit = target && isSpan ? units.units.find((u) => u.tier === "defined" && u.span[0] === target.span[0] && u.span[1] === target.span[1]) : undefined;
  // A unit from the fallback source is looked up there (never merged with MW), even when its canonical form is the surface.
  const lookupSelection = target && exactUnit && !target.canonical && !target.source && (exactUnit.canonical !== target.surface || exactUnit.source === "wiktionary")
    ? { ...target, canonical: exactUnit.canonical, ...(exactUnit.source === "wiktionary" ? { source: "wiktionary" as const } : {}) }
    : target;
  const lookup = useContextualSense(curatedWord ? null : lookupSelection);
  const resolving = lookup.loading || waitingForUnits || (isSpan && units.loading && lookup.outcome === null);
  // Exact-sense identity: a verified dictionary sense of the same lexical unit is the learning object.
  // The curated phrase is used only when the dictionary has no sense for it.
  const phrase = curatedPhrase && !resolving && lookup.outcome === null ? curatedPhrase : null;
  const showDictionary = !waitingForUnits;

  let unit: LookupUnit | null = null;
  if (phrase) {
    unit = { sense: { id: phrase.id, lemma: phrase.text, partOfSpeech: "phrase", definition: phrase.definition, definitionVi: phrase.definitionVi, example: phrase.example }, alternatives: [], usage: phrase.usage };
  } else if (curatedWord) {
    unit = {
      sense: { id: curatedWord.id, lemma: curatedWord.word, partOfSpeech: curatedWord.partOfSpeech, definition: curatedWord.definition, definitionVi: curatedWord.definitionVi },
      alternatives: [],
      usage: curatedWord.usage,
    };
  } else if (showDictionary && lookup.outcome?.status === "resolved") {
    unit = { sense: lookup.outcome.primary, alternatives: lookup.outcome.alternatives };
  }
  const uncertainCandidates = showDictionary && lookup.outcome?.status === "uncertain" ? lookup.outcome.candidates : [];

  const addMeaning = (chosenSense?: ReadingSense, chosenAlternatives?: ReadingSense[]) => {
    if (!target) return;
    const sense = chosenSense ?? unit?.sense;
    const alternatives = chosenAlternatives ?? unit?.alternatives ?? [];
    if (!sense || savedIds.includes(sense.id)) return;
    const meaning = sessionMeaningFor(target, sense, alternatives, unit?.usage);
    setSavedItems((items) => [...items, meaning]);
    saveWord(savedItemFor(meaning, new Date().toISOString()));
  };

  const pickWord = (wordIndex: number) => {
    if (!selection) return;
    const intent = lookupIntent(selection.sentence, wordIndex, wordIndex);
    if (!intent) return;
    // The learner asked for this word on its own: do not promote the larger unit again.
    setStandaloneKey(`${selection.sentence}|${wordIndex}`);
    setSelection({ ...intent, sentence: selection.sentence, wordIndex });
  };

  // The click stays the exact word. A verified unit around it is only offered; the learner chooses it.
  // The selection becomes the surface as written, with the dictionary form as its canonical query.
  const pickSpan = (suggestion: PhraseSuggestion) => {
    if (!selection) return;
    const intent = lookupIntent(selection.sentence, suggestion.span[0], suggestion.span[1]);
    if (!intent) return;
    setStandaloneKey(null);
    setSelection({
      ...intent,
      ...(suggestion.canonical !== intent.surface ? { canonical: suggestion.canonical } : {}),
      ...(suggestion.source === "wiktionary" ? { source: "wiktionary" as const } : {}),
      sentence: selection.sentence,
      wordIndex: suggestion.span[0],
      ...(selection.anchorId ? { anchorId: selection.anchorId } : {}),
    });
  };
  // Every unit that did not replace the click is offered next to it ("Also here"): verified units the clicked word
  // can do without, and weaker evidence a curated unit corroborates. A unit that was promoted is not offered, and
  // after "Just one word" a primary unit is not pushed back at the learner.
  const suggestions = selection && isClick && !promoted ? suggestPhrases(selection.sentence, units.units.filter((u) => u.role !== "primary")) : [];
  const startLookup = (next: WordSelection) => { setStandaloneKey(null); setSelection(next); };

  const closeLookup = () => {
    const anchorId = selection?.anchorId;
    setSelection(null);
    setStandaloneKey(null);
    // The learner's native highlight was left alone for the lookup; dismissing the inspector
    // clears it, otherwise pressing inside it starts a text drag instead of a new selection.
    window.getSelection()?.removeAllRanges();
    if (!anchorId) return;
    setRecentAnchor(anchorId);
    requestAnimationFrame(() => {
      const element = document.getElementById(anchorId);
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const visible = rect.top >= 96 && rect.bottom <= window.innerHeight - 24;
      if (!visible) element.scrollIntoView({ block: "center", behavior: "smooth" });
      element.focus({ preventScroll: true });
    });
  };

  useEffect(() => {
    if (!recentAnchor) return;
    const timer = window.setTimeout(() => setRecentAnchor(null), 1800);
    return () => window.clearTimeout(timer);
  }, [recentAnchor]);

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
            <div className="flex flex-wrap items-center gap-2 text-metadata text-muted-foreground"><span className="rounded-full bg-primary-subtle px-2.5 py-1 font-semibold text-primary">IELTS Reading</span><span>{passage.topic}</span><span>•</span><span>~{passage.estimatedMinutes} min</span></div>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">{passage.title}</h1>
            <p className="mt-3 max-w-2xl text-support text-muted-foreground">Read naturally. Tap a word, or select a phrase, when you want to check it.</p>
            <div className="prototype-reading mt-8 space-y-5 text-[1.08rem] leading-8">{passage.paragraphs.map((paragraph, pIndex) => <ClickableParagraph key={pIndex} text={paragraph} paragraphIndex={pIndex} selectedSelection={target} recentAnchor={recentAnchor} onWord={startLookup} />)}</div>
            <div className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
              <p className="text-support text-muted-foreground">{savedItems.length} {savedItems.length === 1 ? "meaning" : "meanings"} saved from this reading</p>
              <PrimaryButton onClick={savedItems.length === 0 ? () => { setSelection(null); setStep("finished"); } : beginSelection}>{savedItems.length === 0 ? "Finish reading" : "Continue"} <ArrowRight size={17} /></PrimaryButton>
            </div>
          </article>
          <aside className="lg:sticky lg:top-8 lg:self-start">
            {target ? <ContextPanel key={`${target.surface}|${target.wordIndex}|${target.sentence}`} selection={target} unit={unit} uncertainCandidates={uncertainCandidates} uncertainIdiom={showDictionary && lookup.outcome?.status === "uncertain" ? lookup.outcome.idiom : undefined} derived={showDictionary ? lookup.derived : null} phraseSuggestions={suggestions} loading={resolving} savedIds={savedIds} language={language} onAdd={addMeaning} onPickSpan={pickSpan} onPickWord={pickWord} onClose={closeLookup} /> : (
              <p className="text-support text-muted-foreground">Tap a word, or select a phrase, to check its meaning.</p>
            )}
          </aside>
        </main>
      ) : (
        <Selection pool={savedItems} active={active} onToggle={toggleActive} onBack={() => setStep("read")} onContinue={() => setStep("understand")} />
      )}
    </div>
  );
}

/** Whether a native Range covers at least one character of a word token. Touching a boundary does not count. */
function rangeOverlapsToken(range: Range, token: Element): boolean {
  const tokenRange = document.createRange();
  tokenRange.selectNodeContents(token);
  return range.compareBoundaryPoints(Range.START_TO_END, tokenRange) > 0 && range.compareBoundaryPoints(Range.END_TO_START, tokenRange) < 0;
}

/**
 * Reading prose is plain, selectable text: each word is an inline span, not a button, so a
 * native mouse drag can start on any word. One click handler and one mouseup handler on the
 * paragraph turn a click into a one-word lookup and a native selection into a phrase lookup.
 */
function ClickableParagraph({ text, paragraphIndex, selectedSelection, recentAnchor, onWord }: { text: string; paragraphIndex: number; selectedSelection: WordSelection | null; recentAnchor: string | null; onWord: (selection: WordSelection) => void }) {
  const paragraphRef = useRef<HTMLParagraphElement>(null);

  const wordTokens = () => Array.from(paragraphRef.current?.querySelectorAll<HTMLElement>("[data-reading-word]") ?? []);

  /**
   * The word tokens of ONE sentence that the learner's native selection covers, or null when
   * there is no usable selection. A selection may start or end mid-word, in whitespace or in
   * punctuation. One that leaves this paragraph or crosses a sentence is ignored, not guessed.
   */
  const selectedTokens = (): { sentenceEl: HTMLElement; tokens: HTMLElement[] } | null => {
    const paragraph = paragraphRef.current;
    const selection = window.getSelection();
    if (!paragraph || !selection || selection.isCollapsed || selection.rangeCount === 0) return null;
    const range = selection.getRangeAt(0);
    if (!paragraph.contains(range.startContainer) || !paragraph.contains(range.endContainer)) return null;
    const tokens = wordTokens().filter((token) => rangeOverlapsToken(range, token));
    if (tokens.length === 0) return null;
    const sentenceEl = tokens[0].closest<HTMLElement>("[data-sentence-key]");
    if (!sentenceEl || tokens.some((token) => token.closest("[data-sentence-key]") !== sentenceEl)) return null;
    return { sentenceEl, tokens };
  };

  const lookup = (sentenceEl: HTMLElement, first: number, last: number) => {
    const sentence = sentenceEl.dataset.sentence;
    const sentenceKey = sentenceEl.dataset.sentenceKey;
    if (!sentence || !sentenceKey) return;
    // The one place the lookup query is decided: a click is one word, a selection is exactly its span.
    const intent = lookupIntent(sentence, first, last);
    if (!intent) return;
    onWord({ ...intent, sentence, wordIndex: intent.span[0], anchorId: `reading-word-${sentenceKey}-${intent.span[0]}` });
  };

  const tokenIndex = (token: HTMLElement) => Number(token.dataset.wordIndex);

  // Native selection across words: the browser keeps its own highlight; we only read it.
  const handleMouseUp = () => {
    const found = selectedTokens();
    if (!found || found.tokens.length < 2) return; // one word is the click path
    const indexes = found.tokens.map(tokenIndex);
    lookup(found.sentenceEl, Math.min(...indexes), Math.max(...indexes));
  };

  const handleClick = (event: React.MouseEvent<HTMLParagraphElement>) => {
    const token = (event.target as HTMLElement).closest<HTMLElement>("[data-reading-word]");
    const sentenceEl = token?.closest<HTMLElement>("[data-sentence-key]");
    if (!token || !sentenceEl) return;
    // The click that ends a drag selection must not become a second, single-word lookup.
    if ((selectedTokens()?.tokens.length ?? 0) > 1) return;
    lookup(sentenceEl, tokenIndex(token), tokenIndex(token));
  };

  // One tab stop per paragraph; arrow keys move between words, Enter or Space looks one up.
  const handleKeyDown = (event: React.KeyboardEvent<HTMLParagraphElement>) => {
    const token = (event.target as HTMLElement).closest<HTMLElement>("[data-reading-word]");
    const sentenceEl = token?.closest<HTMLElement>("[data-sentence-key]");
    if (!token || !sentenceEl) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      lookup(sentenceEl, tokenIndex(token), tokenIndex(token));
      return;
    }
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    const tokens = wordTokens();
    const next = tokens[tokens.indexOf(token) + step];
    if (!next) return;
    event.preventDefault();
    next.focus();
  };

  return <p ref={paragraphRef} onMouseUp={handleMouseUp} onClick={handleClick} onKeyDown={handleKeyDown}>{splitSentences(text).map((sentence, sIndex) => {
    let wordIndex = -1;
    const trimmed = sentence.trim();
    const sentenceKey = `${paragraphIndex}-${sIndex}`;
    const parts = sentence.split(new RegExp(`(${WORD_PATTERN.source})`, "g"));
    return <span key={sIndex} data-sentence={trimmed} data-sentence-key={sentenceKey}>{parts.map((part, index) => {
      if (index % 2 === 0) {
        const attached = index > 0 ? /^\S*/.exec(part)![0].length : 0;
        return <span key={index}>{part.slice(attached)}</span>;
      }
      const trailing = /^\S*/.exec(parts[index + 1] ?? "")![0];
      const position = ++wordIndex;
      const anchorId = `reading-word-${sentenceKey}-${position}`;
      const active = selectedSelection?.sentence === trimmed && position >= selectedSelection.span[0] && position <= selectedSelection.span[1];
      const returning = recentAnchor === anchorId;
      return <span key={index} className="whitespace-nowrap"><span id={anchorId} data-reading-word data-word-index={position} tabIndex={sIndex === 0 && position === 0 ? 0 : -1} className={`underline-offset-4 transition-colors hover:text-primary focus-visible:underline focus-visible:decoration-2 focus-visible:outline-none ${active ? "text-primary underline decoration-2" : returning ? "underline decoration-primary/60 decoration-2" : ""}`}>{part}</span>{trailing}</span>;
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
