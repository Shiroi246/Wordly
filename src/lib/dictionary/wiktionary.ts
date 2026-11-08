/**
 * Wiktionary (via WiktAPI.dev) adapter for the lexical fallback.
 *
 * Server-side only. Raw WiktApi response shapes stay inside this file; the rest of Wordly sees only
 * `LexicalCandidate`. Used only after Merriam-Webster has no independent usable meaning.
 *
 * What is promoted from the spike (each rule was exercised on real captured responses):
 * - English entries only (other languages share the same response);
 * - a real independent gloss; pointer senses (alternative form, inflected form) are not meanings;
 * - senses tagged `obsolete` or `archaic` are dropped;
 * - a structured `alt_of` / `form_of` link is followed ONE hop, and only when the target entry itself
 *   lists the queried form among its forms (verified from the target's side). Nothing is guessed,
 *   shortened or concatenated.
 * Domain filtering is not done here: it needs the sentence, and this inventory is context-free.
 *
 * Observed live schema (differs from the docs example):
 * - `/definitions` has `pos`, `lang_code`, glosses, tags, examples;
 * - the full entry has `alt_of`, `form_of`, `topics`, `forms` but no `pos` or language.
 * They are joined by index and the join is dropped if the lists or glosses disagree.
 */

import type { LexicalCandidate } from "./lexical-candidate";

const WIKTAPI_BASE = "https://api.wiktapi.dev/v1/en/word";

/**
 * One deadline for a whole lookup. Measured: typical single requests 0.4-1.8 s; a verified
 * alternative-form hop adds one more parallel round (about 2 s in total); stalls were 10-30 s.
 * 4 s covers the normal worst case with margin and cuts off the stalls.
 */
export const WIKTAPI_TIMEOUT_MS = 4000;

export const WIKTIONARY_LICENSE = "CC BY-SA 4.0 and GFDL";
const SOURCE_NAME = "Wiktionary (via WiktAPI.dev)";

const POS: Record<string, string> = {
  noun: "noun", verb: "verb", adj: "adjective", adv: "adverb", prep: "preposition", conj: "conjunction",
  pron: "pronoun", intj: "interjection", det: "determiner", num: "numeral", name: "proper noun",
  phrase: "phrase", prep_phrase: "prepositional phrase", particle: "particle", article: "article",
};
const REJECT_TAGS = new Set(["obsolete", "archaic"]);
const POINTER_TAGS = new Set(["alt-of", "form-of", "alternative"]);

export type WiktionaryLookup =
  | { status: "found"; candidates: LexicalCandidate[] }
  /** The provider answered: it has no entry, or no usable meaning. This is a real "no result". */
  | { status: "no-result"; reason: "no-entry" | "no-usable-meaning" }
  /** The provider could not be reached in time. This says nothing about whether the word has a meaning. */
  | { status: "failed"; reason: "timeout" | "unavailable" };

interface RawSense { glosses?: string[]; tags?: string[]; examples?: { text?: string; type?: string }[] }
interface RawDefinitionEntry { pos: string; lang_code: string; senses: RawSense[] }
interface RawFullSense { glosses?: string[]; alt_of?: { word?: string }[]; form_of?: { word?: string }[]; topics?: string[] }
interface RawFullEntry { senses?: RawFullSense[]; forms?: { form?: string }[] }
interface RawWord { definitions: RawDefinitionEntry[]; full: RawFullEntry[] | null }

interface Sense {
  pos: string;
  gloss: string;
  example?: string;
  labels: string[];
  /** A structured link to another lexical item, or "unresolved" when tagged as a pointer without a target. */
  pointer?: { kind: "alt-of" | "form-of"; targets: string[] } | "unresolved";
}

class ProviderFailure extends Error {
  reason: "timeout" | "unavailable";
  constructor(reason: "timeout" | "unavailable") {
    super(`WiktApi ${reason}`);
    this.reason = reason;
  }
}

async function getJson(url: string, fetchImpl: typeof fetch, signal: AbortSignal): Promise<{ status: number; body: any }> {
  try {
    const response = await fetchImpl(url, { signal });
    if (response.status === 404) return { status: 404, body: null };
    if (!response.ok) throw new ProviderFailure("unavailable");
    return { status: response.status, body: await response.json() };
  } catch (error) {
    if (error instanceof ProviderFailure) throw error;
    const name = (error as { name?: string })?.name;
    if (signal.aborted || name === "TimeoutError" || name === "AbortError") throw new ProviderFailure("timeout");
    throw new ProviderFailure("unavailable");
  }
}

async function fetchWord(word: string, fetchImpl: typeof fetch, signal: AbortSignal): Promise<RawWord | null> {
  const base = `${WIKTAPI_BASE}/${encodeURIComponent(word)}`;
  const [definitions, full] = await Promise.all([getJson(`${base}/definitions`, fetchImpl, signal), getJson(base, fetchImpl, signal)]);
  if (definitions.status === 404 || !Array.isArray(definitions.body?.definitions)) return null;
  return { definitions: definitions.body.definitions, full: Array.isArray(full.body?.entries) ? full.body.entries : null };
}

function readSenses(word: string, raw: RawWord): { senses: Sense[]; forms: string[] } {
  const aligned = raw.full !== null && raw.full.length === raw.definitions.length;
  const senses: Sense[] = [];
  const forms: string[] = [];

  raw.definitions.forEach((entry, entryIndex) => {
    if (entry.lang_code !== "en") return;
    const fullEntry = aligned ? raw.full?.[entryIndex] : undefined;
    for (const form of fullEntry?.forms ?? []) if (form.form) forms.push(form.form);

    entry.senses.forEach((sense, senseIndex) => {
      const extra = fullEntry?.senses?.[senseIndex];
      const full = !extra?.glosses || JSON.stringify(extra.glosses) === JSON.stringify(sense.glosses) ? extra : undefined;
      const tags = sense.tags ?? [];
      if (tags.some((tag) => REJECT_TAGS.has(tag))) return;

      const gloss = (sense.glosses ?? []).join(" — ").trim();
      const altOf = (full?.alt_of ?? []).map((x) => x.word).filter((w): w is string => Boolean(w));
      const formOf = (full?.form_of ?? []).map((x) => x.word).filter((w): w is string => Boolean(w));
      let pointer: Sense["pointer"];
      if (altOf.length > 0) pointer = { kind: "alt-of", targets: altOf };
      else if (formOf.length > 0) pointer = { kind: "form-of", targets: formOf };
      else if (tags.some((tag) => POINTER_TAGS.has(tag))) pointer = "unresolved";

      // A real, independent gloss: not empty, not just the word itself.
      if (!pointer && (gloss.length < 12 || gloss.toLowerCase() === word.toLowerCase())) return;

      senses.push({
        pos: POS[entry.pos] ?? entry.pos,
        gloss,
        example: (sense.examples ?? []).find((x) => x.type === "example")?.text,
        labels: Array.from(new Set([...tags, ...(full?.topics ?? [])].filter((t) => !POINTER_TAGS.has(t)))),
        pointer,
      });
    });
  });
  return { senses, forms };
}

export function wiktionaryUrl(headword: string): string {
  return `https://en.wiktionary.org/wiki/${encodeURIComponent(headword.trim().split(" ").join("_"))}`;
}

function toCandidate(surfaceForm: string, headword: string, sense: Sense, relationship?: LexicalCandidate["relationship"]): LexicalCandidate {
  return {
    provider: "wiktionary",
    surfaceForm,
    headword,
    partOfSpeech: sense.pos,
    definition: sense.gloss,
    ...(sense.example ? { example: sense.example } : {}),
    ...(sense.labels.length > 0 ? { labels: sense.labels } : {}),
    ...(relationship ? { relationship } : {}),
    provenance: { source: SOURCE_NAME, url: wiktionaryUrl(headword), license: WIKTIONARY_LICENSE },
  };
}

/** Look one exact query up in Wiktionary. Never rewrites, shortens or guesses the query. */
export async function lookupWiktionary(
  query: string,
  options: { fetch?: typeof fetch; timeoutMs?: number } = {}
): Promise<WiktionaryLookup> {
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const signal = AbortSignal.timeout(options.timeoutMs ?? WIKTAPI_TIMEOUT_MS);
  try {
    const first = await fetchWord(query, fetchImpl, signal);
    if (!first) return { status: "no-result", reason: "no-entry" };

    const candidates: LexicalCandidate[] = [];
    const followed = new Set<string>();
    for (const sense of readSenses(query, first).senses) {
      if (!sense.pointer) { candidates.push(toCandidate(query, query, sense)); continue; }
      if (sense.pointer === "unresolved") continue;

      // One hop only: a target's own pointers are never followed.
      for (const target of sense.pointer.targets) {
        const key = target.toLowerCase();
        if (key === query.toLowerCase() || followed.has(key)) continue;
        followed.add(key);
        const raw = await fetchWord(target, fetchImpl, signal);
        if (!raw) continue;
        const resolved = readSenses(target, raw);
        // Verified from the target's side: it must list the queried form among its own forms.
        if (!resolved.forms.some((form) => form.toLowerCase() === query.toLowerCase())) continue;
        for (const targetSense of resolved.senses) {
          if (!targetSense.pointer) candidates.push(toCandidate(query, target, targetSense, { kind: sense.pointer.kind, verified: true }));
        }
      }
    }
    return candidates.length > 0 ? { status: "found", candidates } : { status: "no-result", reason: "no-usable-meaning" };
  } catch (error) {
    if (error instanceof ProviderFailure) return { status: "failed", reason: error.reason };
    throw error;
  }
}
