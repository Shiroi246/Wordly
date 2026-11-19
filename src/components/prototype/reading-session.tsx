"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useReadingSessionValue } from "@/components/reading-session-memory";
import { useLanguage } from "@/components/language-provider";
import { saveWord } from "@/lib/guest-storage";
import type { ReadingPassage } from "@/data/reading-passages";
import { WORD_PATTERN, splitSentences, type ContextSenseOutcome, type ReadingSense } from "@/lib/reading/context-sense";
import { lookupIntent } from "@/lib/reading/lookup-intent";
import { promotableUnit, promotedTarget } from "@/lib/reading/unit-promotion";
import { instantiationUndecidable } from "@/lib/reading/unit-role";
import { outcomeForTarget, selectionClaimable } from "@/lib/reading/target-claim";
import { phraseSuggestions as suggestPhrases, type PhraseSuggestion } from "@/lib/reading/phrase-assist";
import { findPhrase } from "@/lib/reading/phrases";
import { recordMisses } from "@/lib/reading/misses";
import { planDay2, planPractice, type TaskResult } from "@/lib/reading/practice";
import { allResolved, canCheck as canCheckAnswers, checkAnswers, createQuestionState, markReviewed, needAnotherLookCount, setAnswer, evidenceView } from "@/lib/reading/questions";
import { savedItemFor, sessionMeaningFor, shortDefinition, type SenseOrigin, type SessionMeaning } from "@/lib/reading/session";
import { PracticeComplete, PracticeStep, ReadingFinished, UnderstandStep } from "./learning-stages";
import { PrimaryButton, PrototypeHeader } from "./prototype-ui";
import { ContextPanel, type LookupUnit } from "./reading-panel";
import { validatedContextSense } from "@/lib/reading/context-support";
import { validatedPassageSense } from "@/lib/reading/passage-senses";
import { QuestionsPanel } from "./reading-questions";
import { useContextualSense, type WordSelection } from "./use-contextual-sense";
import { useLexicalUnits } from "./use-lexical-units";
import { usePersonalSense } from "./use-personal-sense";

type Step = "read" | "questions" | "finished" | "select" | "understand" | "practice" | "done" | "day2" | "day2-done";

export function ReadingSession({ passage }: { passage: ReadingPassage }) {
  return <ReadingSessionContent key={passage.slug} passage={passage} />;
}

function ReadingSessionContent({ passage }: { passage: ReadingPassage }) {
  const { language, setLanguage } = useLanguage();
  const sessionKey = passage.slug;
  const [step, setStep] = useReadingSessionValue<Step>(`${sessionKey}:step`, () => "read");
  // What the learner clicked or selected. The unit actually looked up is `target`, derived below.
  const [selection, setSelection] = useState<WordSelection | null>(null);
  // The click for which the learner asked for the single word, so a larger unit is not promoted again.
  const [standaloneKey, setStandaloneKey] = useState<string | null>(null);
  const [recentAnchor, setRecentAnchor] = useState<string | null>(null);
  // Only meanings saved from this Reading enter this session; My Words is never read back in.
  const [savedItems, setSavedItems] = useReadingSessionValue<SessionMeaning[]>(`${sessionKey}:saved`, () => []);
  const [active, setActive] = useReadingSessionValue<string[]>(`${sessionKey}:active`, () => []);
  const [results, setResults] = useReadingSessionValue<TaskResult[]>(`${sessionKey}:results`, () => []);
  const [day2Results, setDay2Results] = useReadingSessionValue<TaskResult[]>(`${sessionKey}:day2`, () => []);

  // Reading Questions (optional per passage). Question state lives here so it survives lookups, switching between
  // Reading and Questions, and evidence review. It never touches savedItems: questions create no vocabulary.
  const questions = useMemo(() => passage.questions ?? [], [passage.questions]);
  const hasQuestions = questions.length > 0;
  const [questionState, setQuestionState] = useReadingSessionValue(`${sessionKey}:questions`, () => createQuestionState(questions));
  const [questionsOpened, setQuestionsOpened] = useReadingSessionValue(`${sessionKey}:opened`, () => false);
  // Below the desktop breakpoint Reading and Questions are two panes of one state; on desktop both are visible.
  const [pane, setPane] = useReadingSessionValue<"reading" | "questions">(`${sessionKey}:pane`, () => "reading");
  const [reviewingId, setReviewingId] = useReadingSessionValue<string | null>(`${sessionKey}:reviewing`, () => null);
  const [viOverride, setViOverride] = useReadingSessionValue<boolean | null>(`${sessionKey}:vi`, () => null);
  const viQuestions = viOverride ?? language === "VI";
  const [cachedPosition] = useReadingSessionValue(`${sessionKey}:position`, () => ({ visited: false, window: 0, article: 0, aside: 0, panes: { reading: 0, questions: 0 } }));
  const position = useRef(cachedPosition);
  const [returning] = useState(() => cachedPosition.visited);
  const restoring = useRef(returning);
  const paneScroll = useRef(cachedPosition.panes);
  const articleRef = useRef<HTMLElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  const asideScroll = useRef(0);
  const evidenceRegionRef = useRef<HTMLDivElement>(null);
  const reviewingQuestion = questions.find((question) => question.id === reviewingId) ?? null;
  const evidence = reviewingQuestion ? evidenceView(reviewingQuestion) : null;
  const inQuestions = step === "questions";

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
  const exactSpanUnit = target && isSpan ? units.units.find((u) => u.tier === "defined" && u.span[0] === target.span[0] && u.span[1] === target.span[1]) : undefined;
  // An explicit selection is the surface the learner wants help with, NOT a claim that the span is one lexical unit, and a
  // dictionary unit matching it exactly is only a candidate. When that candidate is one Wordly cannot tell apart from ordinary
  // syntax (see `instantiationUndecidable`), the span is not looked up as the unit and does not take its identity: the unit
  // is offered ("Also here") and opening it is the learner's deliberate act. A curated phrase or an already chosen unit keeps its path.
  const explicitSpan = Boolean(target && isSpan && !target.canonical && !target.source && !target.phraseId);
  // This is its own decision, not the click's: a selection is judged by the unit's class, whatever role a click on one of its words would get.
  const undecidedUnit = explicitSpan && exactSpanUnit && !exactSpanUnit.spellingVariant && instantiationUndecidable(exactSpanUnit) ? exactSpanUnit : undefined;
  const exactUnit = undecidedUnit ? undefined : exactSpanUnit;
  // An exact dictionary match proves the interpretation EXISTS, not that this sentence instantiates it, and selecting adds no
  // confidence. Without independent support (the unit is primary for a click on one of its words) the selection is still looked
  // up and directly reachable, but its senses stay a chooser; the learner's pick is learner-selected (see selectionClaimable).
  // A promoted click is not a selection (its target may carry no canonical when the unit equals the surface): its own path decides.
  const unclaimedSelection = explicitSpan && !promoted && !selectionClaimable(exactUnit);
  // Even a supported selection target does not prove its sole dictionary sense: with no positive sense evidence it stays a chooser.
  const explicitSelection = explicitSpan && !promoted;
  // The unit evidence must be in before a plain span is looked up, so a result for the bare words never flashes first.
  const holdForUnits = explicitSpan && units.loading;
  // A unit from the fallback source is looked up there (never merged with MW), even when its canonical form is the surface.
  const lookupSelection = target && exactUnit && !target.canonical && !target.source && (exactUnit.canonical !== target.surface || exactUnit.source === "wiktionary")
    ? { ...target, canonical: exactUnit.canonical, ...(exactUnit.source === "wiktionary" ? { source: "wiktionary" as const } : {}) }
    : target;
  const lookup = useContextualSense(curatedWord || undecidedUnit || holdForUnits ? null : lookupSelection);
  // What the lookup may CLAIM given how its target came about (a unit the learner deliberately opened is never claimed;
  // see `outcomeForTarget`).
  const outcome: ContextSenseOutcome | null = target ? outcomeForTarget(target, lookup.outcome, { unclaimedSelection, explicitSelection }) : lookup.outcome;
  const resolving = lookup.loading || waitingForUnits || holdForUnits || (isSpan && units.loading && lookup.outcome === null);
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
  } else if (showDictionary && outcome) {
    // Selective Context Support: an editor validated this exact encounter against one real sense, so show it as the
    // confident meaning instead of the chooser. Only for the plain clicked word, only while the mapping is current;
    // otherwise (no mapping, stale mapping, a larger unit) the normal resolver flow below is unchanged.
    // Authored evidence validates against the full current source inventory, before resolver POS ranking.
    const supported = validatedContextSense(passage.contextSupport, target, lookup.senses);
    const suggested = outcome.status === "uncertain" && !outcome.idiom
      ? validatedPassageSense(passage.contextSuggestions, passage.paragraphs, target, lookup.senses) : null;
    if (supported) unit = { sense: supported.sense, alternatives: supported.others, origin: "authored" };
    else if (outcome.status === "resolved") unit = { sense: outcome.primary, alternatives: outcome.alternatives, origin: "context-resolved" };
    else if (suggested) unit = { sense: suggested.sense, alternatives: suggested.others, origin: "ai-selected", aiSelected: true };
  }
  const uncertainCandidates = showDictionary && outcome?.status === "uncertain" ? outcome.candidates : [];
  const meaningCheck = usePersonalSense(passage, target, lookup.senses, !unit && !resolving && outcome?.status === "uncertain" && !outcome.idiom);

  const addMeaning = (chosenSense?: ReadingSense, chosenAlternatives?: ReadingSense[], chosenOrigin?: SenseOrigin) => {
    if (!target) return;
    const sense = chosenSense ?? unit?.sense;
    const alternatives = chosenAlternatives ?? unit?.alternatives ?? [];
    if (!sense || savedIds.includes(sense.id)) return;
    // A pick from an unresolved candidate set arrives with its own origin ("learner-selected"); otherwise the lookup's.
    const meaning = sessionMeaningFor(target, sense, alternatives, unit?.usage, chosenOrigin ?? unit?.origin);
    if (saveWord(savedItemFor(meaning, new Date().toISOString()))) {
      setSavedItems((items) => [...items, meaning]);
    }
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
      // Always recorded, even when it equals the surface: it is what tells a unit the learner DELIBERATELY opened from a raw
      // drag-selection of the same words (which the capability boundary treats as surface intent only).
      canonical: suggestion.canonical,
      ...(suggestion.source === "wiktionary" ? { source: "wiktionary" as const } : {}),
      sentence: selection.sentence,
      wordIndex: suggestion.span[0],
      ...(selection.anchorId ? { anchorId: selection.anchorId } : {}),
    });
  };
  // Every unit that did not replace the click is offered next to it ("Also here"): verified units the clicked word
  // can do without, and weaker evidence a curated unit corroborates. A unit that was promoted is not offered, and
  // after "Just one word" a primary unit is not pushed back at the learner.
  // An explicit span that matches an undecidable unit is offered the dictionary form of that unit, never converted to it.
  const declinedOffer = selection && undecidedUnit ? suggestPhrases(selection.sentence, [undecidedUnit]).map((offer) => (offer.canonical !== offer.text ? { ...offer, text: offer.canonical } : offer)) : [];
  const suggestions = selection && isClick && !promoted ? suggestPhrases(selection.sentence, units.units.filter((u) => u.role !== "primary")) : declinedOffer;
  const startLookup = (next: WordSelection) => {
    // The lookup panel takes the questions' place on desktop; remember where the learner was in the questions.
    if (!selection) asideScroll.current = asideRef.current?.scrollTop ?? 0;
    setStandaloneKey(null);
    setSelection(next);
  };

  const closeLookup = () => {
    const anchorId = selection?.anchorId;
    setSelection(null);
    setStandaloneKey(null);
    requestAnimationFrame(() => { if (asideRef.current) asideRef.current.scrollTop = asideScroll.current; });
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

  // Every meaning saved in this Reading goes straight into Day 0 Practice: pressing `Add this meaning` was the learner's
  // decision, so the old selection hop is bypassed here (the Selection step stays in code, unused by this flow).
  const beginPractice = () => {
    position.current.window = window.scrollY;
    position.current.article = articleRef.current?.scrollTop ?? 0;
    position.current.aside = asideRef.current?.scrollTop ?? 0;
    setActive(savedIds);
    setStep("practice");
  };
  const backFromPractice = () => setStep(questionsOpened ? "questions" : "read");

  // --- Reading Questions: Reading <-> Questions, evidence review ---
  const clearLookup = () => { setSelection(null); setStandaloneKey(null); window.getSelection()?.removeAllRanges(); };
  const switchPane = (next: "reading" | "questions") => {
    if (next === pane) return;
    paneScroll.current[pane] = window.scrollY;
    clearLookup();
    setPane(next);
  };
  const openQuestions = () => {
    clearLookup();
    paneScroll.current.reading = window.scrollY;
    paneScroll.current.questions = 0;
    setQuestionsOpened(true);
    setPane("questions");
    setStep("questions");
  };
  // After a check, lead the learner to the first question that still needs another look (the Questions pane only:
  // no switch to Reading, no evidence shown). Every answer is kept.
  const checkQuestions = () => {
    const next = checkAnswers(questionState, questions);
    setQuestionState(next);
    const first = questions.find((question) => next[question.id].status === "review");
    if (!first) return;
    requestAnimationFrame(() => {
      const card = document.getElementById(`question-${first.id}`);
      card?.scrollIntoView({ block: "start" });
      card?.querySelector<HTMLElement>("[data-review-control]")?.focus({ preventScroll: true });
    });
  };
  // Back to the English evidence. All answers, saved meanings and attempts are kept. The correct answer is not shown.
  const reviewInReading = (id: string) => {
    clearLookup();
    paneScroll.current.questions = window.scrollY;
    setQuestionState((current) => markReviewed(current, id));
    setReviewingId(id);
    setPane("reading");
  };
  const backToQuestions = () => {
    const id = reviewingId;
    clearLookup();
    setReviewingId(null);
    setPane("questions");
    if (id) requestAnimationFrame(() => {
      const card = document.getElementById(`question-${id}`);
      card?.scrollIntoView({ block: "nearest" });
      // Hand focus back to the control the learner came from, not to BODY.
      card?.querySelector<HTMLElement>("[data-review-control]")?.focus({ preventScroll: true });
    });
  };

  // On narrow screens the panes swap: restore each pane's own scroll position.current.
  useEffect(() => {
    if (restoring.current || !inQuestions || reviewingId) return;
    window.scrollTo(0, paneScroll.current[pane]);
  }, [pane, inQuestions, reviewingId]);

  // Evidence review: move focus to the review region (its text names the question), without scrolling.
  useEffect(() => {
    if (restoring.current || !inQuestions || !reviewingId) return;
    const frame = requestAnimationFrame(() => evidenceRegionRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [inQuestions, reviewingId]);

  // Mobile lookup bottom sheet: keep the tapped word and its sentence visible above the sheet. Desktop is untouched.
  const lookupAnchorId = selection?.anchorId;
  useEffect(() => {
    if (!lookupAnchorId) return;
    const sheet = asideRef.current;
    if (!sheet || !window.matchMedia("(max-width: 1023.98px)").matches) return;
    const reveal = () => {
      const word = document.getElementById(lookupAnchorId);
      if (!word) return;
      // The visible band is between the (sticky) site header and the sheet. Show the whole sentence when it fits,
      // otherwise at least the tapped word.
      const header = document.querySelector("header");
      const headerBottom = header && getComputedStyle(header).position !== "static" ? header.getBoundingClientRect().bottom : 0;
      const top = headerBottom + 12;
      const bottom = sheet.getBoundingClientRect().top - 12;
      const sentence = word.closest<HTMLElement>("[data-sentence]");
      const sentenceRect = sentence?.getBoundingClientRect();
      const anchor = sentenceRect && sentenceRect.height <= bottom - top ? sentenceRect : word.getBoundingClientRect();
      if (anchor.top >= top && anchor.bottom <= bottom) return;
      const wanted = anchor === sentenceRect ? top : top + Math.max(0, (bottom - top - anchor.height) * 0.4);
      window.scrollBy({ top: anchor.top - wanted, behavior: "auto" });
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, [lookupAnchorId]);

  // Evidence review: bring the marked paragraph into view (the passage scrolls on desktop, the page on mobile).
  useEffect(() => {
    if (restoring.current || !inQuestions || !evidence) return;
    const frame = requestAnimationFrame(() => document.getElementById(`reading-paragraph-${evidence.paragraph}`)?.scrollIntoView({ block: "start", behavior: "smooth" }));
    return () => cancelAnimationFrame(frame);
  }, [inQuestions, evidence?.questionId, evidence?.paragraph]); // eslint-disable-line react-hooks/exhaustive-deps

  // Route roundtrips restore Reading, not an asynchronously re-resolved lookup panel.
  // Keep nested desktop pane positions as well as the mobile document position.
  useLayoutEffect(() => {
    position.current.visited = true;
    const restore = () => {
      if (!returning || (step !== "read" && step !== "questions")) return;
      window.scrollTo({ top: position.current.window, behavior: "instant" });
      if (articleRef.current) articleRef.current.scrollTop = position.current.article;
      if (asideRef.current) asideRef.current.scrollTop = position.current.aside;
    };
    restore();
    // Next also restores document scroll during navigation. Restore nested panes after that,
    // before the next paint; do not record its temporary heading scroll as the learner's position.
    const frame = requestAnimationFrame(() => { restore(); restoring.current = false; });
    return () => cancelAnimationFrame(frame);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    if (step !== "read" && step !== "questions") return;
    const remember = () => {
      if (restoring.current || !articleRef.current) return;
      position.current.window = window.scrollY;
      position.current.article = articleRef.current?.scrollTop ?? 0;
      position.current.aside = selection ? asideScroll.current : asideRef.current?.scrollTop ?? 0;
    };
    document.addEventListener("scroll", remember, true);
    return () => document.removeEventListener("scroll", remember, true);
  }, [step, position, selection]);

  const previousStep = useRef(step);
  useLayoutEffect(() => {
    const previous = previousStep.current;
    previousStep.current = step;
    if (previous === step) return;
    if (step === "read" || step === "questions") {
      if (previous === "read" || previous === "questions") return;
      restoring.current = true;
      requestAnimationFrame(() => { restoring.current = false; });
      window.scrollTo({ top: position.current.window, behavior: "instant" });
      if (articleRef.current) articleRef.current.scrollTop = position.current.article;
      if (asideRef.current) asideRef.current.scrollTop = position.current.aside;
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    const heading = document.querySelector<HTMLElement>("main h1");
    heading?.setAttribute("tabindex", "-1");
    heading?.focus({ preventScroll: true });
  }, [step, position]);

  const toggleActive = (id: string) => setActive((items) => items.includes(id) ? items.filter((x) => x !== id) : [...items, id]);

  const shell = { language, setLanguage };

  if (step === "finished") return <ReadingFinished {...shell} onReadAgain={() => { setSelection(null); setStep("read"); }} />;
  const startOver = () => {
    position.current.window = 0; position.current.article = 0; position.current.aside = 0;
    paneScroll.current.reading = 0; paneScroll.current.questions = 0;
    setStandaloneKey(null); setRecentAnchor(null);
    setSavedItems([]); setSelection(null); setActive([]); setResults([]); setDay2Results([]);
    setQuestionState(createQuestionState(questions)); setQuestionsOpened(false); setReviewingId(null); setPane("reading"); setViOverride(null);
    setStep("read");
  };
  if (step === "day2-done") return <PracticeComplete eyebrow="Day 2 Review" meanings={activeMeanings} results={day2Results} {...shell} onBackToReading={startOver} />;
  if (step === "day2" && day2Tasks.length) return <PracticeStep label="Day 2 Review" tasks={day2Tasks} {...shell} onBack={() => setStep("done")} onDone={(finished) => { recordMisses(finished); setDay2Results(finished); setStep("day2-done"); }} />;
  if (step === "done") return <PracticeComplete meanings={activeMeanings} results={results} {...shell} onBackToReading={startOver} onStartDay2={() => setStep("day2")} />;
  if (step === "understand" && activeMeanings.length) return <UnderstandStep meanings={activeMeanings} {...shell} onBack={() => setStep("select")} onDone={() => setStep("practice")} />;
  if (step === "practice" && tasks.length) return <PracticeStep tasks={tasks} {...shell} onBack={backFromPractice} onDone={(finished) => { recordMisses(finished); setResults(finished); setStep("done"); }} />;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PrototypeHeader {...shell} />
      {step === "read" || inQuestions ? (
        <main className={inQuestions ? `mx-auto grid max-w-6xl gap-8 px-4 ${target ? "pb-[70vh]" : "pb-28"} pt-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:pb-8` : `mx-auto grid max-w-6xl gap-8 px-4 pt-8 ${target ? "pb-[70vh]" : "pb-8"} sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:py-12`}>
          {inQuestions && reviewingQuestion && (
            // Evidence review: one clear way back. Fixed to the bottom on narrow screens, a banner above the panes on desktop.
            <div ref={evidenceRegionRef} tabIndex={-1} role="region" aria-label="Evidence review" className="fixed inset-x-0 bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] lg:static lg:col-span-2 lg:rounded-xl lg:border lg:px-5 lg:shadow-none">
              {/* True / False / Not Given questions all get the same wording, so the wording never hints at Not Given. */}
              <p className="min-w-0 flex-1 text-support"><span className="font-semibold">{reviewingQuestion.type === "true-false-not-given" ? "Check this part of the reading." : "Reread this part with the question in mind."}</span> <span className="text-muted-foreground">{reviewingQuestion.type === "true-false-not-given" ? "Is the information in the question actually stated here? " : ""}“{reviewingQuestion.prompt}”</span></p>
              <PrimaryButton onClick={backToQuestions}><ArrowLeft size={17} /> Back to questions</PrimaryButton>
            </div>
          )}
          {inQuestions && !reviewingQuestion && (
            <nav aria-label="Reading and Questions" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-2 gap-2 border-t border-border bg-surface px-4 py-3 lg:hidden">
              {(["reading", "questions"] as const).map((name) => (
                <button key={name} type="button" onClick={() => switchPane(name)} aria-pressed={pane === name} className={`min-h-11 rounded-md border text-control font-semibold ${pane === name ? "border-primary bg-primary-subtle text-primary" : "border-border text-muted-foreground"}`}>{name === "reading" ? "Reading" : "Questions"}</button>
              ))}
            </nav>
          )}
          <article ref={articleRef} className={`rounded-xl border border-border bg-surface p-6 sm:p-9 ${inQuestions ? `${pane === "questions" ? "hidden lg:block" : ""} lg:overflow-y-auto ${reviewingQuestion ? "lg:max-h-[calc(100vh-14rem)]" : "lg:max-h-[calc(100vh-8rem)]"}` : ""}`}>
            <div className="flex flex-wrap items-center gap-2 text-metadata text-muted-foreground"><span className="rounded-full bg-primary-subtle px-2.5 py-1 font-semibold text-primary">{passage.type}</span><span>{passage.topic}</span></div>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">{passage.title}</h1>
            <p className="mt-3 max-w-2xl text-support text-muted-foreground">Read naturally. Tap a word, or select a phrase, when you want to check it.</p>
            <div className="prototype-reading mt-8 space-y-5 text-[1.08rem] leading-8">{passage.paragraphs.map((paragraph, pIndex) => <ClickableParagraph key={pIndex} text={paragraph} paragraphIndex={pIndex} selectedSelection={target} recentAnchor={recentAnchor} marked={inQuestions && evidence?.paragraph === pIndex} onWord={startLookup} />)}</div>
            {hasQuestions ? (
              <div className="mt-9 border-t border-border pt-6">
                <p className="text-support text-muted-foreground">{savedItems.length} {savedItems.length === 1 ? "meaning" : "meanings"} saved from this reading</p>
                {!inQuestions && (
                  <>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <PrimaryButton onClick={openQuestions}>Check your understanding <ArrowRight size={17} /></PrimaryButton>
                    </div>
                    <p className="mt-3 text-metadata text-muted-foreground">{questions.length} short questions about this reading. You can reread and check words as you answer.</p>
                  </>
                )}
              </div>
            ) : (
              <div className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
                <p className="text-support text-muted-foreground">{savedItems.length} {savedItems.length === 1 ? "meaning" : "meanings"} saved from this reading</p>
                <PrimaryButton onClick={savedItems.length === 0 ? () => { setSelection(null); setStep("finished"); } : beginPractice}>{savedItems.length === 0 ? "Finish reading" : "Continue"} <ArrowRight size={17} /></PrimaryButton>
              </div>
            )}
          </article>
          <aside ref={asideRef} className={`lg:sticky lg:top-8 lg:self-start ${target ? "max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:max-h-[65vh] max-lg:overflow-y-auto max-lg:border-t max-lg:border-border max-lg:bg-background max-lg:p-3 max-lg:shadow-[0_-4px_12px_rgba(0,0,0,0.08)]" : ""} ${inQuestions ? `lg:overflow-y-auto ${reviewingQuestion ? "lg:max-h-[calc(100vh-14rem)]" : "lg:max-h-[calc(100vh-8rem)]"}` : ""}`}>
            {target ? <ContextPanel key={`${target.surface}|${target.wordIndex}|${target.sentence}`} selection={target} unit={unit} meaningCheck={meaningCheck} uncertainCandidates={uncertainCandidates} uncertainIdiom={showDictionary && outcome?.status === "uncertain" ? outcome.idiom : undefined} derived={showDictionary ? lookup.derived : null} phraseSuggestions={suggestions} loading={resolving} error={lookup.error} onRetry={lookup.retry} savedIds={savedIds} language={language} onAdd={addMeaning} onPickSpan={pickSpan} onPickWord={pickWord} onClose={closeLookup} /> : (
              inQuestions ? null : <p className="text-support text-muted-foreground">Tap a word, or select a phrase, to check its meaning.</p>
            )}
            {inQuestions && (
              // Kept mounted while a word is looked up (desktop swaps it for the lookup panel), so no answer is lost.
              <div className={`${pane === "questions" ? "block" : "hidden"} ${target ? "lg:hidden" : "lg:block"}`}>
                <QuestionsPanel
                  questions={questions}
                  state={questionState}
                  vi={viQuestions}
                  onToggleVi={() => setViOverride(!viQuestions)}
                  onAnswer={(id, answer) => setQuestionState((current) => setAnswer(current, id, answer))}
                  onCheck={checkQuestions}
                  canCheck={canCheckAnswers(questionState)}
                  hasChecked={Object.values(questionState).some((progress) => progress.status !== "open")}
                  resolved={allResolved(questionState)}
                  needAnotherLook={needAnotherLookCount(questionState)}
                  reviewingId={reviewingId}
                  onReview={reviewInReading}
                  savedCount={savedItems.length}
                  onPractice={beginPractice}
                />
              </div>
            )}
          </aside>
        </main>
      ) : (
        <Selection pool={savedItems} active={active} onToggle={toggleActive} onBack={() => setStep(questionsOpened ? "questions" : "read")} onContinue={() => setStep("practice")} />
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
function ClickableParagraph({ text, paragraphIndex, selectedSelection, recentAnchor, marked = false, onWord }: { text: string; paragraphIndex: number; selectedSelection: WordSelection | null; recentAnchor: string | null; /** Evidence review: the paragraph the learner is returned to. A light region mark that does not show the answer. */ marked?: boolean; onWord: (selection: WordSelection) => void }) {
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

  return <p ref={paragraphRef} id={`reading-paragraph-${paragraphIndex}`} data-evidence-region={marked ? "true" : undefined} onMouseUp={handleMouseUp} onClick={handleClick} onKeyDown={handleKeyDown} className={`scroll-mt-36 lg:scroll-mt-6 ${marked ? "rounded bg-primary-subtle shadow-[0_0_0_10px_var(--primary-subtle)]" : ""}`}>{splitSentences(text).map((sentence, sIndex) => {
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
