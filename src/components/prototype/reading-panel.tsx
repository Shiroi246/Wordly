"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, X } from "lucide-react";
import type { DerivedFormMatch } from "@/lib/dictionary/mw";
import type { ReadingSense } from "@/lib/reading/context-sense";
import { exampleForEncounter } from "@/lib/reading/example-fit";
import type { PhraseSuggestion } from "@/lib/reading/phrase-assist";
import { groupByPhrase, MAX_SENSE_CHOICES, MORE_SENSE_CHOICES, organizeChoices, windowOf } from "@/lib/reading/sense-choices";
import { SourceNote } from "@/components/source-note";
import { readingGloss, shortDefinition, type SenseOrigin } from "@/lib/reading/session";
import { spanWords } from "@/lib/reading/sentence";
import type { WordSelection } from "./use-contextual-sense";
import { AddButton, MeaningLines, type Language } from "./prototype-ui";
import { useReferenceEntries, useWordFamily } from "./use-word-reference";
import { ContextExplanationView } from "./context-explanation";

const POS_ABBREVIATION: Record<string, string> = { noun: "n.", verb: "v.", adjective: "adj.", adverb: "adv." };

function LookupHeading({ word, selection, partOfSpeech }: { word: string; selection: WordSelection; partOfSpeech?: string }) {
  return (
    <div>
      <h2 className="text-2xl font-semibold tracking-tight capitalize">{word}</h2>
      {partOfSpeech && <p className="mt-1 text-metadata italic text-muted-foreground">{partOfSpeech}</p>}
      {word.toLowerCase() !== selection.surface.toLowerCase() && (
        <p className="mt-1 text-metadata text-muted-foreground">In the reading: “{selection.surface}”</p>
      )}
    </div>
  );
}

function ReadingSource({ source }: { source?: ReadingSense["source"] }) {
  if (!source) return null;
  return <details data-reading-source className="mt-3 text-metadata text-muted-foreground">
    <summary className="cursor-pointer py-2">Credits</summary>
    <SourceNote source={source} className="mt-1" />
  </details>;
}

/** Read a definition directly; only its Add button records the learner's intent. */
function DictionaryMeaning({ sense, selection, compact, showIdentity, saved, language, onAdd }: {
  sense: ReadingSense; selection: WordSelection; compact: boolean; showIdentity?: boolean;
  saved: boolean; language: Language; onAdd: () => void;
}) {
  return (
    <article data-reading-sense={sense.id} data-sense-origin="learner-selected" className="py-4 first:pt-0">
      {showIdentity && <p className="mb-1 text-metadata italic text-muted-foreground">{sense.lemma} · {sense.partOfSpeech}</p>}
      <p className={compact ? "text-support leading-6" : "text-body leading-7"}>{readingGloss(sense).text}</p>
      {language === "VI" && sense.definitionVi && <p lang="vi" className="mt-1 text-support text-vi">{sense.definitionVi}</p>}
      <ReadingExample selection={selection} sense={sense} />
      <ReadingSource source={sense.source} />
      <AddButton saved={saved} label="Add this meaning" onClick={onAdd} className="mt-3" />
    </article>
  );
}

/** What the Reading resolved a click to: the one meaning met here, plus reference-only others. */
export interface LookupUnit {
  aiSelected?: boolean;
  sense: ReadingSense;
  alternatives: ReadingSense[];
  usage?: string;
  /** Why Wordly offers this sense. Absent for curated content. A learner's pick is never "context-resolved". */
  origin?: SenseOrigin;
}

type PanelProps = {
  meaningCheck?: { pending: boolean; error: string; retry: () => void };
  selection: WordSelection;
  unit: LookupUnit | null;
  uncertainCandidates?: ReadingSense[];
  /** The listed idiom the word sits in, when that is why the meaning is uncertain. */
  uncertainIdiom?: string;
  /** The word is only a run-on of another entry: no meaning of its own. */
  derived?: DerivedFormMatch | null;
  loading: boolean;
  error?: boolean;
  onRetry?: () => void;
  savedIds: string[];
  language: Language;
  onAdd: (sense?: ReadingSense, alternatives?: ReadingSense[], origin?: SenseOrigin) => void;
  /** Verified phrases around a single clicked word, offered as an explicit choice. */
  phraseSuggestions?: PhraseSuggestion[];
  /** The learner chose a suggested phrase: look that exact span up. */
  onPickSpan?: (suggestion: PhraseSuggestion) => void;
  /** Phrase clicks can fall back to one of their words. */
  onPickWord: (wordIndex: number) => void;
  onClose: () => void;
};

/**
 * A dictionary example demonstrates how the displayed exact sense is used. The Reading sentence is already visible beside
 * the panel, so it is not repeated. Each displayed sense shows it only when `exampleForEncounter` accepts
 * the sense's own source example (not the Reading sentence; contains the encountered form when that differs from the
 * lemma). Gloss length or a controlled gloss does not matter. Nothing is generated to fill the slot.
 */
function ReadingExample({ selection, sense }: { selection: WordSelection; sense: ReadingSense }) {
  const example = exampleForEncounter(sense, selection.surface, selection.sentence);
  if (example === null) return null;
  return (
    <div className="mt-4">
      <p className="text-metadata font-semibold text-muted-foreground">Example</p>
      <p className="mt-1 text-support leading-6 italic text-foreground">{example}</p>
    </div>
  );
}

/** The secondary way back to a single word when a larger lexical unit was promoted (or a phrase was selected). */
function JustOneWord({ selection, onPickWord }: { selection: WordSelection; onPickWord: (wordIndex: number) => void }) {
  const words = spanWords(selection.sentence, selection.span);
  if (words.length < 2) return null;
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-2 text-metadata text-muted-foreground">
      Just one word:
      {words.map((word) => <button key={word.index} onClick={() => onPickWord(word.index)} className="min-h-8 font-medium text-foreground underline underline-offset-4 hover:text-primary">{word.text.toLowerCase()}</button>)}
    </p>
  );
}

export function ContextPanel({ selection, unit, uncertainCandidates = [], uncertainIdiom, derived = null, phraseSuggestions = [], loading, error = false, onRetry, savedIds, language, onAdd, onPickSpan = () => {}, onPickWord, onClose, meaningCheck }: PanelProps) {
  const [inspecting, setInspecting] = useState<string | null>(null);
  const closeButton = <button onClick={onClose} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-subtle" aria-label="Close meaning"><X size={18} /></button>;

  if (!unit && uncertainCandidates.length > 0) return (
    <>
    <UncertainSenseChooser
      selection={selection}
      candidates={uncertainCandidates}
      idiom={uncertainIdiom}
      phraseSuggestions={phraseSuggestions}
      savedIds={savedIds}
      language={language}
      onAdd={onAdd}
      onPickSpan={onPickSpan}
      onPickWord={onPickWord}
      onClose={onClose}
    />
    {meaningCheck?.pending && <p role="status" className="mt-3 text-support text-muted-foreground">Checking this meaning once. The result will be kept with your reading.</p>}
    {meaningCheck?.error && <p role="alert" className="mt-3 text-support text-muted-foreground">{meaningCheck.error} <button className="min-h-11 text-primary underline" onClick={meaningCheck.retry}>Retry meaning check</button></p>}
    </>
  );

  if (!unit && derived && inspecting) return <FamilyEntryView word={inspecting} language={language} onBack={() => setInspecting(null)} onClose={onClose} />;

  if (!unit && derived) return (
    <div className="rounded-xl border border-border bg-surface p-6">
      <div className="flex items-start justify-between gap-3">
        <div><h2 className="text-2xl font-semibold tracking-tight capitalize">{selection.surface}</h2><p className="mt-1 text-metadata italic text-muted-foreground">{derived.partOfSpeech}</p></div>
        {closeButton}
      </div>
      <p className="mt-5 text-support leading-6 text-foreground">Listed under “{derived.parent.word}”; no separate definition is available.</p>
      <ContextExplanationView key={`${selection.sentence}|${selection.surface}|${selection.span.join(":")}`} selection={selection} />
      <button onClick={() => setInspecting(derived.parent.word)} className="mt-5 inline-flex min-h-11 items-center text-control font-medium text-primary hover:underline">See the meanings of “{derived.parent.word}”</button>
    </div>
  );

  if (!unit) {
    const spanned = spanWords(selection.sentence, selection.span);
    const isPhrase = spanned.length > 1;
    return (
      <div className="rounded-xl border border-border bg-surface p-6">
        <div className="flex items-start justify-between gap-3"><h2 className="text-2xl font-semibold tracking-tight capitalize">{selection.surface}</h2>{closeButton}</div>
        <p className="mt-5 text-support text-muted-foreground">{loading ? "Looking up this word…" : error ? "Dictionary lookup is temporarily unavailable. Please try again." : isPhrase ? (phraseSuggestions.length > 0 ? `Wordly can’t tell whether “${selection.surface}” is one dictionary expression in this sentence.` : `No dictionary entry found for “${selection.surface}”.`) : "No dictionary entry found for this word."}</p>
        {!loading && error && onRetry && <button onClick={onRetry} className="mt-3 inline-flex min-h-11 items-center text-control font-medium text-primary hover:underline">Try again</button>}
        {!loading && <ContextExplanationView key={`${selection.sentence}|${selection.surface}|${selection.span.join(":")}`} selection={selection} />}
        {!loading && isPhrase && <JustOneWord selection={selection} onPickWord={onPickWord} />}
        {!loading && <PhraseSuggestions suggestions={phraseSuggestions} onPick={onPickSpan} />}
      </div>
    );
  }

  if (inspecting) return <FamilyEntryView word={inspecting} language={language} onBack={() => setInspecting(null)} onClose={onClose} />;

  const { sense } = unit;
  const gloss = readingGloss(sense);
  return (
    <div className="rounded-xl border border-border bg-surface p-6">
      <div className="flex items-start justify-between gap-3">
        <LookupHeading word={sense.lemma} selection={selection} partOfSpeech={sense.partOfSpeech} />
        {closeButton}
      </div>
      <div className="mt-5 rounded-lg bg-primary-subtle p-4">
        <p className="text-metadata font-semibold text-primary">{unit.aiSelected ? "Suggested meaning here" : "Meaning here"}</p>
        <div className="mt-2"><MeaningLines definition={sense.definition} definitionVi={sense.definitionVi} gloss={gloss.text} language={language} size="panel" /></div>
        <ReadingSource source={sense.source} />
        {unit.aiSelected && <p className="mt-2 text-metadata text-muted-foreground">AI-selected dictionary meaning</p>}
      </div>
      <ReadingExample selection={selection} sense={sense} />
      <AddButton saved={savedIds.includes(sense.id)} label="Add this meaning" onClick={() => onAdd()} className="mt-6 w-full" />
      <PhraseSuggestions suggestions={phraseSuggestions} onPick={onPickSpan} />
      <JustOneWord selection={selection} onPickWord={onPickWord} />
      {!sense.source && <Link href={{ pathname: "/dictionary", query: { word: sense.lemma, ...((unit.origin === "authored" || unit.origin === "context-resolved") ? { meaning: sense.id } : {}) } }} className="mt-3 inline-flex min-h-11 items-center text-control font-medium text-primary hover:underline">Open in Dictionary</Link>}
    </div>
  );
}

/**
 * The secondary pattern for a larger unit around the clicked word: "Also here: green roofs". It is an offer, never
 * an automatic switch: the lookup stays the clicked word until the learner chooses it.
 */
function PhraseSuggestions({ suggestions, onPick }: { suggestions: PhraseSuggestion[]; onPick: (suggestion: PhraseSuggestion) => void }) {
  if (suggestions.length === 0) return null;
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-3 text-metadata text-muted-foreground">
      Also here:
      {suggestions.map((suggestion) => <button key={suggestion.text} onClick={() => onPick(suggestion)} className="min-h-8 font-medium text-foreground underline underline-offset-4 hover:text-primary">{suggestion.text}</button>)}
    </p>
  );
}

/**
 * The resolver could not tell which sense fits. Definitions are readable without a selection step.
 * Add saves only that exact sense with origin "learner-selected" and leaves the list visible.
 * Ranking and canonical forms never assert contextual confidence. Nothing is graded.
 *
 * Every candidate the resolver kept is reachable: the first few are shown, the rest appear on request.
 */
function UncertainSenseChooser({ selection, candidates, idiom, phraseSuggestions, savedIds, language, onAdd, onPickSpan, onPickWord, onClose }: { selection: WordSelection; candidates: ReadingSense[]; idiom?: string; phraseSuggestions: PhraseSuggestion[]; savedIds: string[]; language: Language; onAdd: (sense?: ReadingSense, alternatives?: ReadingSense[], origin?: SenseOrigin) => void; onPickSpan: (suggestion: PhraseSuggestion) => void; onPickWord: (wordIndex: number) => void; onClose: () => void }) {
  const [reveals, setReveals] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const [showExpressions, setShowExpressions] = useState(false);
  const [showOtherUses, setShowOtherUses] = useState(false);
  const [otherReveals, setOtherReveals] = useState<Record<string, number>>({});
  // A standalone word's own meanings are listed apart from senses filed under a phrasal verb / expression; nothing is dropped.
  const { plain, otherUses, expressions } = organizeChoices(candidates, spanWords(selection.sentence, selection.span).length < 2);
  const { shown: choices, remaining, next } = windowOf(plain, reveals);
  const expressionGroups = groupByPhrase(expressions);
  // After "Show more meanings" focus moves to the first meaning that appeared, so the button disappearing (when
  // nothing is left) never drops keyboard focus to the page.
  useEffect(() => {
    if (reveals === 0) return;
    listRef.current?.querySelectorAll<HTMLButtonElement>("button")[MAX_SENSE_CHOICES + (reveals - 1) * MORE_SENSE_CHOICES]?.focus();
  }, [reveals]);
  const showIdentity = new Set(plain.map((item) => item.partOfSpeech)).size > 1 || new Set(plain.map((item) => item.lemma)).size > 1;
  const dictionaryWord = candidates[0]?.lemma ?? selection.surface;
  const headingWord = new Set(candidates.map((sense) => sense.lemma)).size === 1 ? dictionaryWord : selection.surface;
  const lead = candidates[0];
  // A sense from the fallback source has no Merriam-Webster Dictionary page: link its own source page instead.
  const dictionaryLink = lead?.source
    ? null
    : <Link href={`/dictionary?word=${encodeURIComponent(dictionaryWord)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-control font-medium text-primary hover:underline">Open in Dictionary</Link>;
  const closeButton = <button onClick={onClose} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-subtle" aria-label="Close meanings"><X size={18} /></button>;

  if (candidates.length === 0) return null;

  // Exactly one retained candidate (the FULL set, not a visible window or group): there is no choice to make, so show it
  // as a neutral dictionary `Meaning`. One candidate is not contextual confidence (never `Meaning here`); the learner's
  // explicit Add is what establishes the sense, so it is saved as "learner-selected".
  if (candidates.length === 1) {
    const only = candidates[0];
    return (
      <div className="rounded-xl border border-border bg-surface p-6" data-single-unresolved>
        <div className="flex items-start justify-between gap-3">
          <LookupHeading word={only.lemma} selection={selection} partOfSpeech={only.partOfSpeech} />
          {closeButton}
        </div>
        {idiom && <p className="mt-4 text-support leading-6 text-muted-foreground">Part of the phrase “{idiom}”, which has its own meaning. This is a meaning of “{selection.surface}” on its own.</p>}
        <div className="mt-5 rounded-lg border border-border bg-surface-subtle p-4">
          <p className="text-metadata font-semibold text-muted-foreground">Meaning</p>
          <div className="mt-2"><MeaningLines definition={only.definition} definitionVi={only.definitionVi} gloss={readingGloss(only).text} language={language} size="panel" /></div>
          <ReadingSource source={only.source} />
        </div>
        <ReadingExample selection={selection} sense={only} />
        <ContextExplanationView key={`${selection.sentence}|${selection.surface}|${selection.span.join(":")}`} selection={selection} />
        <AddButton saved={savedIds.includes(only.id)} label="Add this meaning" onClick={() => onAdd(only, [], "learner-selected")} className="mt-6 w-full" />
        <PhraseSuggestions suggestions={phraseSuggestions} onPick={onPickSpan} />
        <JustOneWord selection={selection} onPickWord={onPickWord} />
        <div className="mt-3 flex flex-wrap items-center gap-x-4">{dictionaryLink}</div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-6">
      <div className="flex items-start justify-between gap-3">
        <LookupHeading word={headingWord} selection={selection} partOfSpeech={showIdentity ? undefined : plain[0]?.partOfSpeech} />
        {closeButton}
      </div>
      {idiom &&<p className="mt-4 text-support leading-6 text-muted-foreground">Part of the phrase “{idiom}”, which has its own meaning. These are meanings of “{selection.surface}” on its own.</p>}
      <p className="mt-5 text-support text-muted-foreground">A meaning for this sentence hasn’t been confirmed yet.</p>
      <ContextExplanationView key={`${selection.sentence}|${selection.surface}|${selection.span.join(":")}`} selection={selection} />
      <details data-dictionary-meanings className="mt-3">
      <summary className="cursor-pointer py-2 text-control font-medium text-primary">View dictionary meanings</summary>
      {/* A neutral dictionary-style list: the first candidate is not presented as certified for this sentence. */}
      <p className="mt-5 text-metadata font-semibold text-muted-foreground">Meanings</p>
      {/* A larger unit that did not replace the click is offered here; choosing it stays the learner's action. */}
      <PhraseSuggestions suggestions={phraseSuggestions} onPick={onPickSpan} />
      <div ref={listRef} className="mt-4 divide-y divide-border">
        {choices.map((sense, index) => (
          <DictionaryMeaning key={sense.id} sense={sense} selection={selection} compact={index > 0} showIdentity={showIdentity}
            saved={savedIds.includes(sense.id)} language={language}
            onAdd={() => onAdd(sense, candidates.filter((other) => other.id !== sense.id), "learner-selected")} />
        ))}
      </div>
      {remaining > 0 && (
        <button type="button" onClick={() => setReveals((count) => count + 1)} className="mt-2 inline-flex min-h-11 items-center text-control font-medium text-primary hover:underline">
          Show {next} more meaning{next === 1 ? "" : "s"}{remaining > next ? ` (${remaining} not shown)` : ""}
        </button>
      )}
      {otherUses.length > 0 && (
        <div className="mt-2">
          <button type="button" onClick={() => setShowOtherUses((open) => !open)} aria-expanded={showOtherUses} className="inline-flex min-h-11 items-center text-control font-medium text-muted-foreground hover:text-foreground">
            {showOtherUses ? "Hide" : "Show"} other uses ({otherUses.reduce((total, group) => total + group.senses.length, 0)})
          </button>
          {showOtherUses && (
            <div data-other-uses className="mt-1 grid gap-3">
              <p className="text-metadata font-semibold text-muted-foreground">Other uses</p>
              {otherUses.map((group) => {
                const window = windowOf(group.senses, otherReveals[group.key] ?? 0);
                return (
                  <div key={group.key}>
                    <p className="text-metadata italic text-muted-foreground">{otherUses.some((item) => item.lemma !== group.lemma) || group.lemma !== plain[0]?.lemma ? `${group.lemma} · ` : ""}{group.partOfSpeech}</p>
                    <div className="mt-1 grid gap-2">
                      {window.shown.map((sense) => (
                        <DictionaryMeaning key={sense.id} sense={sense} selection={selection} compact
                          saved={savedIds.includes(sense.id)} language={language}
                          onAdd={() => onAdd(sense, candidates.filter((other) => other.id !== sense.id), "learner-selected")} />
                      ))}
                    </div>
                    {window.remaining > 0 && (
                      <button type="button" onClick={() => setOtherReveals((current) => ({ ...current, [group.key]: (current[group.key] ?? 0) + 1 }))} className="mt-1 inline-flex min-h-11 items-center text-control font-medium text-primary hover:underline">
                        Show {window.next} more {group.partOfSpeech} meaning{window.next === 1 ? "" : "s"}{window.remaining > window.next ? ` (${window.remaining} not shown)` : ""}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {expressions.length > 0 && (
        <div className="mt-2">
          <button type="button" onClick={() => setShowExpressions((open) => !open)} aria-expanded={showExpressions} className="inline-flex min-h-11 items-center text-control font-medium text-muted-foreground hover:text-foreground">
            {showExpressions ? "Hide" : "Show"} expressions with “{dictionaryWord}” ({expressions.length})
          </button>
          {showExpressions && (
            <div data-expressions className="mt-1 grid gap-3">
              <p className="text-metadata font-semibold text-muted-foreground">Expressions with “{dictionaryWord}”</p>
              {expressionGroups.map((group) => (
                <div key={group.phrase}>
                  <p className="text-metadata italic text-muted-foreground">{group.phrase}</p>
                  <div className="mt-1 grid gap-2">
                    {group.senses.map((sense) => (
                      <DictionaryMeaning key={sense.id} sense={sense} selection={selection} compact
                          saved={savedIds.includes(sense.id)} language={language}
                          onAdd={() => onAdd(sense, candidates.filter((other) => other.id !== sense.id), "learner-selected")} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      </details>
      <JustOneWord selection={selection} onPickWord={onPickWord} />
      <div className="mt-2">{dictionaryLink}</div>
    </div>
  );
}

/** Secondary, reference-only relatives from the dictionary's word-family index; omitted when there are none. */
function WordFamilySection({ headword, partOfSpeech, onInspect }: { headword: string; partOfSpeech: string; onInspect: (word: string) => void }) {
  const family = useWordFamily(headword);
  if (family.length === 0) return null;
  return (
    <div className="mt-3 border-t border-border pt-3">
      <p className="text-metadata font-semibold text-muted-foreground">Word family</p>
      <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-support">
        <li><span className="font-medium">{headword}</span> <span className="text-metadata text-muted-foreground">· {POS_ABBREVIATION[partOfSpeech] ?? partOfSpeech}</span></li>
        {family.map((item) => (
          <li key={item.word}><button onClick={() => onInspect(item.word)} className="min-h-8 font-medium text-foreground underline underline-offset-4 hover:text-primary">{item.word}</button> <span className="text-metadata text-muted-foreground">· {POS_ABBREVIATION[item.partOfSpeech]}</span></li>
        ))}
      </ul>
    </div>
  );
}

/** A related form's own dictionary meanings. Reference only: saving a sense happens in the Dictionary. */
function FamilyEntryView({ word, language, onBack, onClose }: { word: string; language: Language; onBack: () => void; onClose: () => void }) {
  const { entries, loading } = useReferenceEntries(word);
  return (
    <div className="rounded-xl border border-border bg-surface p-6">
      <div className="flex items-start justify-between gap-3">
        <button onClick={onBack} className="inline-flex min-h-11 items-center gap-2 text-control font-medium text-muted-foreground hover:text-foreground"><ArrowLeft size={17} /> Back to meaning</button>
        <button onClick={onClose} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-subtle" aria-label="Close meaning"><X size={18} /></button>
      </div>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight capitalize">{word}</h2>
      {!entries && <p className="mt-4 text-support text-muted-foreground">{loading ? "Looking up this word…" : "No dictionary entry found for this word."}</p>}
      {entries && (
        <div className="mt-3 space-y-4">
          {entries.map((entry) => (
            <div key={`${entry.word}-${entry.partOfSpeech}`}>
              <p className="text-metadata italic text-muted-foreground">{entry.partOfSpeech}</p>
              <ul className="mt-1 divide-y divide-border">
                {entry.meanings.slice(0, 4).map((meaning, index) => (
                  <li key={index} className="py-2">
                    <p className="text-support leading-6">{shortDefinition(meaning.definition)}</p>
                    {language === "VI" && meaning.definitionVi && <p className="mt-1 text-support text-muted-foreground">{meaning.definitionVi}</p>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <Link href={`/dictionary?word=${encodeURIComponent(word)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-control font-medium text-primary hover:underline">Open in Dictionary to save a meaning</Link>
        </div>
      )}
    </div>
  );
}
