"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Navbar } from "@/components/navbar";
import { useLanguage } from "@/components/language-provider";
import { useSavedWords } from "@/lib/guest-storage";
import { isReviewReady, nextReviewDate } from "@/lib/review-schedule";
import { SourceNote } from "@/components/source-note";
import type { Feedback, QuizItem } from "@/lib/practice/test-first";

const button = "inline-flex min-h-12 items-center justify-center rounded-md bg-primary px-5 text-control font-medium text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";
const labels = { correct: "Meaning expressed clearly", almost: "Almost — check this detail", "different-meaning": "A different meaning", unclear: "Not enough detail yet" };
type Stage = "home" | "loading" | "quiz" | "results" | "explain" | "complete";

async function ask(payload: unknown, signal: AbortSignal) {
  const response = await fetch("/api/practice-feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "AI is unavailable. Please try again.");
  return data;
}

export function TestFirstPractice() {
  const { language, setLanguage } = useLanguage();
  const { savedWords } = useSavedWords();
  const [stage, setStage] = useState<Stage>("home");
  const [items, setItems] = useState<QuizItem[]>([]);
  const [answers, setAnswers] = useState<number[]>([]);
  const [index, setIndex] = useState(0);
  const [response, setResponse] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [reviews, setReviews] = useState<Array<{ answer: string; feedback: Feedback | null; helped: boolean }>>([]);
  const [recalling, setRecalling] = useState(false);
  const [helped, setHelped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [seen, setSeen] = useState<string[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }, [stage, index]);
  const remaining = savedWords.filter(m => !seen.includes(m.id));
  // A different starting item avoids immediately repeating the last explanation.
  const current = items[recalling && items.length > 2 ? (index + 1) % items.length : index];
  const score = items.filter((q, i) => answers[i] === q.correctIndex).length;
  const nextDue = nextReviewDate(savedWords);

  async function startRound(reset = false) {
    if (controller.current) return;
    const pool = reset ? savedWords : remaining;
    const ready = pool.filter(m => isReviewReady(m));
    const selected = [...(ready.length ? ready : pool)].sort((a, b) => Number(Boolean(b.needsAnotherLook)) - Number(Boolean(a.needsAnotherLook)) || Number(Boolean(a.hasPracticed)) - Number(Boolean(b.hasPracticed))).slice(0, 5);
    if (!selected.length) return;
    const abort = new AbortController(); controller.current = abort;
    setStage("loading"); setError("");
    try {
      const questions: QuizItem[] = [];
      for (const meaning of selected) {
        const q = await ask({ action: "question", meaning }, abort.signal);
        if (q.meaning?.id !== meaning.id || q.meaning?.definition !== meaning.definition || !Array.isArray(q.choices) || q.choices.length !== 4 || !Number.isInteger(q.correctIndex) || q.choices[q.correctIndex] !== meaning.definition) throw new Error("A question could not be checked. Please try again.");
        questions.push({ ...q, meaning }); // Preserve local exact sense and attribution.
      }
      if (abort.signal.aborted) return;
      setItems(questions); setAnswers(Array(questions.length).fill(-1)); setReviews([]); setIndex(0); setRecalling(false); setHelped(false);
      if (reset) setSeen([]);
      setStage("quiz");
    } catch (e) {
      if (!abort.signal.aborted) { setError(e instanceof Error ? e.message : "Questions are unavailable."); setStage("home"); }
    } finally { if (controller.current === abort) controller.current = null; }
  }
  async function checkAnswer() {
    if (controller.current || !current || !response.trim()) return;
    const abort = new AbortController(); controller.current = abort; setBusy(true); setError("");
    try {
      const result = await ask({ action: "grade", meaning: current.meaning, answer: response }, abort.signal);
      if (!Object.hasOwn(labels, result.verdict) || typeof result.feedback !== "string") throw new Error("The feedback could not be checked.");
      if (!abort.signal.aborted) setFeedback(result);
    } catch (e) { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Feedback is unavailable."); }
    finally { if (controller.current === abort) controller.current = null; if (!abort.signal.aborted) setBusy(false); }
  }
  function nextExplanation() {
    setReviews(previous => [...previous, { answer: response, feedback, helped }]); setResponse(""); setFeedback(null); setError(""); setHelped(false);
    if (index + 1 < items.length) setIndex(index + 1);
    else { setSeen(previous => [...new Set([...previous, ...items.map(q => q.meaning.id)])]); setStage("complete"); }
  }
  function cancel() {
    controller.current?.abort(); controller.current = null; setBusy(false); setError(""); setStage("home");
  }
  function recallAgain() {
    setRecalling(true); setIndex(0); setResponse(""); setFeedback(null); setError(""); setHelped(false); setStage("explain");
  }
  return <div className="min-h-screen bg-background text-foreground">
    <Navbar language={language} onLanguageChange={setLanguage} />
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex items-center justify-between gap-4"><Link href="/practice" className="text-primary underline">Back to Practice</Link>{stage !== "home" && <button onClick={cancel} className="min-h-12 text-primary underline">End round</button>}</div>
      <h1 ref={heading} tabIndex={-1} className="text-page-title font-semibold tracking-tight outline-none">{stage === "results" ? "Your answers" : stage === "explain" ? recalling ? "Recall once more" : "Put it in your own words" : stage === "complete" ? "Practice complete" : "Try first, then explain"}</h1>
      {error && <p role="alert" className="text-danger">{error}</p>}
      {stage === "home" && <div className="space-y-5">
        <p>Choose meanings first, review your answers, then explain each meaning or give an example.</p>
        <p className="text-support text-muted-foreground">This is a trial with AI-generated questions and feedback. Your responses are sent to the AI provider when you request feedback. Results do not change your review schedule.</p>
        {savedWords.length ? <button className={button} onClick={() => startRound(!remaining.length)}>Start {Math.min(5, remaining.length || savedWords.length)} meanings</button> : <Link href="/reading" className={button}>Go to Reading</Link>}
      </div>}
      {stage === "loading" && <p role="status">Preparing a short round…</p>}
      {stage === "quiz" && current && <section className="space-y-6">
        <p className="text-support text-muted-foreground">Question {index + 1} of {items.length}</p>
        <div><h2 className="text-learning-target font-semibold">{current.meaning.word}</h2><p className="italic text-muted-foreground">{current.meaning.partOfSpeech}</p></div>
        <blockquote className="border-l-2 border-border-strong pl-4">{current.context}</blockquote>
        <fieldset className="space-y-3"><legend className="mb-4 text-question">Which meaning fits this example?</legend>{current.choices.map((choice, choiceIndex) => <label key={choiceIndex} className={`flex cursor-pointer gap-3 rounded-lg border p-4 ${answers[index] === choiceIndex ? "border-primary bg-primary-subtle" : "border-border bg-surface"}`}><input type="radio" name={`question-${index}`} checked={answers[index] === choiceIndex} onChange={() => setAnswers(previous => previous.map((v, i) => i === index ? choiceIndex : v))} className="mt-1 h-5 w-5 shrink-0 accent-primary" /><span>{choice}</span></label>)}</fieldset>
        <div className="flex gap-4">{index > 0 && <button className="min-h-12 text-primary underline" onClick={() => setIndex(index - 1)}>Previous</button>}<button className={button} disabled={answers[index] < 0} onClick={() => index + 1 < items.length ? setIndex(index + 1) : setStage("results")}>{index + 1 === items.length ? "Check answers" : "Next question"}</button></div>
      </section>}
      {stage === "results" && <section className="space-y-6">
        <p className="text-question">{score}/{items.length} correct in this quiz</p>
        <p className="text-support text-muted-foreground">Review the meanings before explaining them yourself. This score is not a measure of mastery.</p>
        {items.map((q, i) => <article key={q.meaning.id} className="space-y-2 border-b border-border pb-5"><h2 className="font-semibold">{q.meaning.word} — <span className={answers[i] === q.correctIndex ? "text-success" : "text-danger"}>{answers[i] === q.correctIndex ? "Correct" : "Incorrect"}</span></h2><p>Your choice: {q.choices[answers[i]]}</p>{answers[i] !== q.correctIndex && <p>Correct meaning: {q.meaning.definition}</p>}<p className="text-support">{q.context}</p><SourceNote source={q.meaning.source} /></article>)}
        <button className={button} onClick={() => { setIndex(0); setResponse(""); setFeedback(null); setStage("explain"); }}>Explain the meanings</button>
      </section>}
      {stage === "explain" && current && <section className="space-y-5">
        <p className="text-support text-muted-foreground">Meaning {index + 1} of {items.length}</p>
        <h2 className="text-learning-target font-semibold">{current.meaning.word} <span className="text-support font-normal italic">{current.meaning.partOfSpeech}</span></h2>
        <blockquote className="border-l-2 border-border-strong pl-4">{current.context}</blockquote>
        <label htmlFor="own-words" className="block text-question">Explain the meaning in your own words, or write an example that clearly shows it. Simple English is fine.</label>
        <p className="text-support text-muted-foreground">{recalling ? "Try to recall before looking at the meaning. A correct answer earlier is worth practising again." : "Try a different situation from the example above — something from your life or an imagined situation. No personal details are needed."}</p>
        {!feedback && <div className="space-y-2"><button type="button" className="min-h-12 text-primary underline" aria-expanded={helped} aria-controls="meaning-help" onClick={() => setHelped(true)}>Show saved meaning</button>{helped && <div id="meaning-help" className="space-y-2 rounded-lg border border-border p-4"><p>{current.meaning.definition}</p><SourceNote source={current.meaning.source} /><p className="text-support text-muted-foreground">Read it, then explain it differently or make your own example. This attempt used help.</p></div>}</div>}
        <textarea id="own-words" value={response} maxLength={1800} disabled={busy || Boolean(feedback)} onChange={e => setResponse(e.target.value)} className="min-h-36 w-full rounded-lg border border-border bg-surface p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
        {!feedback && <button className={button} disabled={!response.trim() || busy} onClick={checkAnswer}>{busy ? "Checking…" : "Get AI feedback"}</button>}
        {feedback && <div role="status" className="space-y-3 rounded-lg border border-border bg-surface p-5"><h3 className="font-semibold">AI feedback: {labels[feedback.verdict]}</h3><p>{feedback.feedback}</p><p className="text-support">Saved meaning: {current.meaning.definition}</p><SourceNote source={current.meaning.source} /><p className="text-support text-muted-foreground">AI can make mistakes. This feedback does not change your review schedule.</p></div>}
        {feedback && <div className="flex flex-wrap gap-4"><button className={button} onClick={nextExplanation}>{index + 1 === items.length ? "Finish round" : "Next meaning"}</button><button className="min-h-12 text-primary underline" onClick={() => setFeedback(null)}>Revise my answer</button></div>}
        {error && !busy && !feedback && <button className="min-h-12 text-primary underline" onClick={nextExplanation}>Continue without AI feedback</button>}
      </section>}
      {stage === "complete" && <section className="space-y-5">
        <p>You completed {items.length} saved meanings. Quiz: {score}/{items.length} correct.</p>
        <p className="text-support text-muted-foreground">{reviews.filter(r => r.feedback).length} responses received AI feedback. {reviews.filter(r => r.helped).length} attempts used the saved meaning for help. Neither score proves long-term recall.</p>
        {!recalling && <div className="space-y-3"><p>{items.length === 1 ? "You can try recalling once more now, or take a break and return on another day." : "You have worked through the meanings. Try recalling them once more without the definitions, including the ones you got right."}</p><button className={button} onClick={recallAgain}>Recall once more</button></div>}
        <div className="space-y-2 border-t border-border pt-5"><h2 className="font-semibold">Come back after a break</h2><p>Spread practice across different days. Before reading the answer, try to recall it and make another example.</p><p className="text-support text-muted-foreground">{nextDue ? `Earliest date in your existing review schedule: ${new Date(nextDue).toLocaleDateString("en-GB")}.` : "Use regular Practice to start a review schedule for your saved meanings."} This trial does not change those dates.</p><Link href="/practice" className="inline-flex min-h-12 items-center text-primary underline">Go to scheduled practice</Link></div>
        {remaining.length > 0 && <button className={button} onClick={() => startRound()}>Practice next {Math.min(5, remaining.length)} meanings</button>}
        <div><Link href="/my-words" className="text-primary underline">Back to My Words</Link></div>
      </section>}
    </main>
  </div>;
}
