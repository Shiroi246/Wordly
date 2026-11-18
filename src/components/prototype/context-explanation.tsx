"use client";
import { useEffect, useRef, useState } from "react";
import { parseExplanation, type ContextExplanation } from "@/lib/reading/context-explanation";
import type { WordSelection } from "./use-contextual-sense";
import { splitAtSpan } from "@/lib/reading/sentence";
import { usePublicBeta } from "@/components/public-beta-provider";

/** Reading assistance only; no source ID, promotion or Save/Practice callback. */
export function ContextExplanationView({ selection }: { selection: WordSelection }) {
  const publicBeta = usePublicBeta();
  const [answer, setAnswer] = useState<ContextExplanation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const explain = async () => {
    if (pending.current) return;
    const controller = new AbortController(); pending.current = controller;
    setLoading(true); setError("");
    try {
      const span = splitAtSpan(selection.sentence, selection.span);
      const input = { target: selection.surface, sentence: selection.sentence, targetStart: span.before.length, targetEnd: span.before.length + span.hit.length };
      const response = await fetch("/api/context-explanation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input), signal: controller.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Explanation unavailable.");
      const result = parseExplanation(JSON.stringify(data), input);
      if (!result) throw new Error("Explanation unavailable. You can still use the dictionary meanings.");
      setAnswer(result);
    } catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Explanation unavailable."); }
    finally { if (!controller.signal.aborted) { setLoading(false); pending.current = null; } }
  };
  if (publicBeta) return null;
  return <section className="mt-5 space-y-2 rounded-lg bg-primary-subtle p-4" aria-label="Context explanation">
    {answer ? <><p className="text-metadata font-semibold text-primary">{answer.status === "uncertain" ? "More context needed" : "In this sentence"}</p><p className="text-body leading-7">{answer.explanation}</p><p className="text-metadata text-muted-foreground">AI explanation · may be inaccurate. Save a dictionary meaning to practise it.</p></> : <>
      <button type="button" disabled={loading} onClick={explain} className="min-h-11 text-control font-semibold text-primary disabled:opacity-60">{loading ? "Explaining…" : error ? "Try explanation again" : "Explain in context"}</button>
      <p className="text-metadata text-muted-foreground">AI uses this sentence to explain the word. The sentence is sent to our AI provider.</p>
    </>}
    {loading && <p role="status" className="sr-only">Loading explanation</p>}
    {error && <p role="alert" className="text-support">{error}</p>}
  </section>;
}
