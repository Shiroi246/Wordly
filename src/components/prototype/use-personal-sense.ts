"use client";
import { useEffect, useState } from "react";
import { browserFetch } from "@/lib/browser-fetch";
import type { ReadingPassage } from "@/data/reading-passages";
import type { WordSelection } from "./use-contextual-sense";
import type { ReadingSense } from "@/lib/reading/context-sense";
import { getAccountClient } from "@/lib/account/client";
import { getStorageEpoch, getStorageOwner } from "@/lib/account/storage";
import { storePersonalSense } from "@/lib/reading/personal-sense-store";
import { inventoryFingerprint, passageFingerprint, passageEncounter, type PassageSense } from "@/lib/reading/passage-senses";

const pending = new Map<string, Promise<{ model: string; inventory: string; selection: PassageSense | null }>>();
export function usePersonalSense(passage: ReadingPassage, target: WordSelection | null, senses: ReadingSense[], eligible: boolean) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ key: "", pending: false, error: "" });
  const stamp = passageFingerprint(passage.paragraphs), inventory = inventoryFingerprint(senses);
  const sentence = target?.sentence ?? "", wordIndex = target?.wordIndex ?? -1, surface = target?.surface ?? "";
  const encounter = target ? passageEncounter(passage.paragraphs, target) : null;
  const anchor = encounter?.anchor;
  const fullParagraph = encounter?.paragraph ?? "";
  const contextStart = fullParagraph.length <= 4000 ? 0 : Math.max(0, (encounter?.offset ?? 0) - 750);
  const paragraph = fullParagraph.length <= 4000 ? fullParagraph : fullParagraph.slice(contextStart, contextStart + 4000);
  const sentenceOffset = (encounter?.offset ?? 0) - contextStart;
  const epoch = getStorageEpoch();
  const checked = passage.contextSuggestions?.passage === stamp && passage.contextSuggestions.checked?.some(s => s.sentence.trim() === sentence.trim() && s.wordIndex === wordIndex && s.inventory === inventory && (s.anchor ? s.anchor === anchor : Boolean(passageEncounter(passage.paragraphs, { sentence, wordIndex }))));
  const full = passage.contextSuggestions?.passage === stamp && (passage.contextSuggestions.checked?.length ?? 0) >= 1000 && !checked;
  const enabled = Boolean(passage.personal && passage.suggestMeanings && eligible && anchor && !checked && !full && senses.length && target && target.span[0] === target.span[1] && !target.canonical && !target.source && !target.phraseId);
  const identity = JSON.stringify([epoch, passage.slug, stamp, anchor, sentence, wordIndex, inventory]);
  const key = identity + attempt;
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    queueMicrotask(() => { if (current) setState({ key, pending: true, error: "" }); });
    let task = pending.get(identity);
    if (!task) {
      task = (async () => {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (getStorageOwner()) {
          const { data: { session } } = await getAccountClient().auth.getSession();
          if (session) headers.Authorization = `Bearer ${session.access_token}`;
        }
        if (getStorageEpoch() !== epoch) throw new Error("Account changed.");
        const response = await browserFetch("/api/passage-sense", { method: "POST", headers, body: JSON.stringify({ surface, sentence, wordIndex, paragraph, sentenceOffset, inventory }) }, 60000);
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Could not check this meaning.");
        if (body.inventory !== inventory) throw new Error("Dictionary meanings changed. Reopen the word to try again.");
        if (!storePersonalSense(passage.slug, stamp, epoch, body, sentence, wordIndex, anchor)) throw new Error("Reading or account changed; result was not saved.");
        return body;
      })();
      pending.set(identity, task);
      void task.finally(() => pending.delete(identity)).catch(() => {});
    }
    void task.then(() => { if (current) setState({ key, pending: false, error: "" }); }, error => {
      if (current) setState({ key, pending: false, error: error instanceof Error ? error.message : "Could not check or save this meaning. Try again." });
    });
    return () => { current = false; };
  }, [enabled, identity, key, epoch, inventory, paragraph, passage.slug, sentence, stamp, surface, wordIndex, anchor, sentenceOffset]);
  return { pending: enabled && (state.key !== key || state.pending), error: full && passage.suggestMeanings ? "This reading's saved AI checks are full. Dictionary meanings remain available." : state.key === key ? state.error : "", retry: () => setAttempt(n => n + 1) };
}
