"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { asReadingPassage, MAX_PASSAGE_LENGTH, MAX_PERSONAL_PASSAGES, PERSONAL_PASSAGES_KEY, parsePersonalPassages, validatePassage, type PersonalPassage } from "@/lib/reading/personal-passages";
import { readLearningStorage, writeLearningStorage } from "@/lib/account/storage";
import { ReadingSession } from "@/components/prototype/reading-session";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("wordly_personal_readings_changed", callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener("wordly_personal_readings_changed", callback); };
}
function snapshot() {
  try { return readLearningStorage(PERSONAL_PASSAGES_KEY) ?? "[]"; } catch { return "unavailable"; }
}
function usePersonalPassages() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  return useMemo(() => {
    try { return { loaded: raw !== null, items: parsePersonalPassages(raw), error: "" }; }
    catch { return { loaded: true, items: [], error: "Your saved readings could not be read. They have been left untouched." }; }
  }, [raw]);
}

export function PersonalReadings() {
  const { items, error } = usePersonalPassages();
  const [removed, setRemoved] = useState<PersonalPassage | null>(null);
  const [writeError, setWriteError] = useState("");
  const change = (update: (current: PersonalPassage[]) => PersonalPassage[]) => {
    try {
      const next = update(parsePersonalPassages(readLearningStorage(PERSONAL_PASSAGES_KEY)));
      if (next.length > MAX_PERSONAL_PASSAGES) throw new Error("full");
      writeLearningStorage(PERSONAL_PASSAGES_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event("wordly_personal_readings_changed")); setWriteError(""); return true;
    } catch { setWriteError("Your readings could not be updated. Please try again."); return false; }
  };
  return <section className="mt-8 space-y-4" aria-label="Your readings">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">Your readings</h2>
      <Link href="/reading/import" className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-4 font-medium text-primary">Add a passage</Link></div>
    <p className="text-support text-muted-foreground">Bring your own English text. Saved on this browser. Sign in to sync across devices.</p>
    {error && <p role="alert">{error}</p>}
    {writeError && <p role="alert">{writeError}</p>}
    {removed && <p role="status" className="text-support">Reading removed. <button className="min-h-11 px-2 font-medium text-primary underline" onClick={() => { if (change(current => current.some(item => item.id === removed.id) ? current : [...current, removed])) setRemoved(null); }}>Undo</button></p>}
    {items.map(item => <div key={item.id} className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4"><Link href={`/reading/personal?id=${encodeURIComponent(item.id)}`} className="min-w-0 flex-1 break-words text-primary hover:underline">{item.title}</Link><button aria-label={`Remove reading ${item.title}`} className="min-h-11 px-2 text-metadata text-muted-foreground hover:underline" onClick={() => { if (change(current => current.filter(other => other.id !== item.id))) setRemoved(item); }}>Remove</button></div>)}
  </section>;
}

export function PassageImport() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [loadingFile, setLoadingFile] = useState(false);
  const fileVersion = useRef(0);
  const field = "mt-2 w-full rounded-md border border-border bg-surface px-4 py-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
  return <form className="space-y-5" onSubmit={event => {
    event.preventDefault();
    if (loadingFile) return;
    const invalid = validatePassage(title, text);
    if (invalid) { setError(invalid); return; }
    try {
      const items = parsePersonalPassages(readLearningStorage(PERSONAL_PASSAGES_KEY));
      if (items.length >= MAX_PERSONAL_PASSAGES) { setError("This browser can hold up to 20 personal readings."); return; }
      const id = crypto.randomUUID();
      writeLearningStorage(PERSONAL_PASSAGES_KEY, JSON.stringify([...items, { id, title: title.trim(), text: text.trim(), createdAt: new Date().toISOString() }]));
      window.dispatchEvent(new Event("wordly_personal_readings_changed"));
      router.push(`/reading/personal?id=${id}`);
    } catch { setError("Could not save this passage. Your text is still here; copy it before leaving this page."); }
  }}>
    <p className="text-support text-muted-foreground">Paste English text or open a .txt file. Guest passages stay in this browser; signed-in passages sync to your account. Requesting an AI explanation sends the selected sentence to our AI provider.</p>
    <label className="block">Title<input className={field} required maxLength={120} value={title} onChange={e => setTitle(e.target.value)} /></label>
    <label className="block">Open a text file<input type="file" accept=".txt,text/plain" className="mt-2 block w-full" onChange={async e => {
      const version = ++fileVersion.current;
      setLoadingFile(false);
      const file = e.target.files?.[0]; if (!file) return;
      if (file.size > 120_000 || !file.name.toLowerCase().endsWith(".txt")) { setError("Choose a .txt file up to 120 KB."); return; }
      setLoadingFile(true);
      try { const content = await file.text(); if (version !== fileVersion.current) return; if (content.length > MAX_PASSAGE_LENGTH) { setError("Use up to 30,000 characters."); return; } setText(content); setTitle(current => current || file.name.replace(/\.txt$/i, "").slice(0, 120)); setError(""); }
      catch { if (version === fileVersion.current) setError("This file could not be read. You can paste the text instead."); }
      finally { if (version === fileVersion.current) setLoadingFile(false); }
    }} /></label>
    <label className="block">Passage<textarea className={`${field} min-h-72`} required maxLength={MAX_PASSAGE_LENGTH} value={text} onChange={e => { fileVersion.current++; setLoadingFile(false); setText(e.target.value); }} /></label>
    <p className="text-metadata text-muted-foreground">{text.length.toLocaleString()} / 30,000 characters</p>
    {error && <p role="alert" className="text-support text-danger">{error}</p>}
    <button disabled={loadingFile} className="min-h-12 rounded-md bg-primary px-6 font-semibold text-white disabled:opacity-50" type="submit">{loadingFile ? "Reading file…" : "Save and read"}</button>
  </form>;
}

export function PersonalReading({ id }: { id: string }) {
  const { items, loaded, error } = usePersonalPassages();
  const [available, setAvailable] = useState(false);
  const [writeError, setWriteError] = useState("");
  useEffect(() => { let current = true; fetch("/api/passage-sense").then(r => r.json()).then(v => { if (current) setAvailable(v.enabled === true); }).catch(() => {}); return () => { current = false; }; }, []);
  if (!loaded) return <p className="p-6" role="status">Loading your reading…</p>;
  const item = items.find(item => item.id === id);
  if (!item) return <main className="mx-auto max-w-3xl space-y-4 p-6"><h1 className="text-2xl font-semibold">Reading unavailable</h1><p>{error || "This passage is not saved in this browser."}</p><Link href="/reading" className="text-primary underline">Back to Reading</Link></main>;
  return <>
    <div className="mx-auto max-w-6xl px-4 pt-4 text-support sm:px-6">
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={Boolean(item.suggestMeanings)} disabled={!available && !item.suggestMeanings} onChange={event => {
        try {
          const current = parsePersonalPassages(readLearningStorage(PERSONAL_PASSAGES_KEY));
          writeLearningStorage(PERSONAL_PASSAGES_KEY, JSON.stringify(current.map(p => p.id === id ? { ...p, suggestMeanings: event.target.checked } : p)));
          window.dispatchEvent(new Event("wordly_personal_readings_changed")); setWriteError("");
        } catch { setWriteError("Could not save this preference. Try again."); }
      }} />Suggest meanings in context</label>
      <p className="text-metadata text-muted-foreground">{available ? "When needed, the word and surrounding paragraph are sent to our AI provider once. Results stay with this reading and sync with your account. Online AI checks require sign-in and have a daily allowance." : "New AI meaning checks are unavailable here. Previously prepared meanings and dictionary lookup still work."}</p>
      {writeError && <p role="alert">{writeError}</p>}
    </div>
    <ReadingSession key={item.id} passage={asReadingPassage(item)} />
  </>;
}
