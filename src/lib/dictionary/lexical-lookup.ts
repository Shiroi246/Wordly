/**
 * Server-side lexical lookup: Merriam-Webster first, Wiktionary only as a gap fallback.
 *
 *   query -> MW -> independent usable meaning?
 *     yes -> MW candidates (STOP; Wiktionary is never called)
 *     no  -> fallback flag ON? -> Wiktionary -> candidates | safe no-result | provider failure
 *
 * Not used by any learner-facing code yet: Reading, Dictionary, saving, My Words and Practice
 * still use the existing MW path. The fallback is OFF unless WORDLY_WIKTAPI_FALLBACK=1 (server env).
 *
 * Server-side only. Do not import from client components.
 */

import { lookupDictionaryForm, type DictionaryLookupResult } from "./mw";
import { candidatesFromMwEntries, type LexicalCandidate, type LexicalProvider } from "./lexical-candidate";
import { lookupWiktionary, type WiktionaryLookup } from "./wiktionary";

/** Server environment flag (no NEXT_PUBLIC prefix, so it is never sent to the browser). Default OFF. */
export const WIKTAPI_FALLBACK_FLAG = "WORDLY_WIKTAPI_FALLBACK";

export function isWiktApiFallbackEnabled(): boolean {
  return process.env[WIKTAPI_FALLBACK_FLAG] === "1";
}

/** What MW had for the query. An undefined run-on exists in MW but has no definition of its own. */
export type MwOutcome = "usable" | "undefined-run-on" | "not-found";

export interface LexicalTrace {
  mw: MwOutcome;
  /** "not-needed": MW answered. "disabled": MW had nothing and the flag is OFF. "attempted": Wiktionary was tried. */
  fallback: "not-needed" | "disabled" | "attempted";
  /** Only when Wiktionary was tried: whether the result came from the in-memory cache. */
  cache?: "hit" | "miss";
}

export type LexicalLookupResult =
  | { status: "found"; provider: LexicalProvider; candidates: LexicalCandidate[]; trace: LexicalTrace }
  /** Safe no-result: no provider produced a usable meaning (this is not a statement about the word). */
  | { status: "no-result"; trace: LexicalTrace }
  /** The fallback provider failed or timed out. Distinct from a no-result: nothing is known about the word. */
  | { status: "fallback-failed"; reason: "timeout" | "unavailable"; trace: LexicalTrace };

export interface LexicalLookupDeps {
  /** Defaults to the production MW form lookup. */
  mwLookup?: (query: string) => Promise<DictionaryLookupResult>;
  wiktTimeoutMs?: number;
}

/** MW has an independent meaning for an entry with real definitions (including a defined run-on). */
function classifyMw(result: DictionaryLookupResult): MwOutcome {
  if ("entries" in result) {
    return result.entries.some((entry) => entry.meanings.some((meaning) => meaning.definition)) ? "usable" : "not-found";
  }
  return result.derived ? "undefined-run-on" : "not-found";
}

// --- small in-memory cache for Wiktionary lookups -----------------------------------------------
// Key: provider + normalised lexical query. Reading context is deliberately NOT part of the key: the
// inventory is context-free, and context belongs to later contextual ranking. Process memory only.
const CACHE_MAX_ENTRIES = 200;
const FOUND_TTL_MS = 24 * 60 * 60 * 1000; // WiktApi marks responses cacheable for a day
const NO_RESULT_TTL_MS = 60 * 60 * 1000; // an answer of "no entry" is cached more briefly
type Cacheable = Extract<WiktionaryLookup, { status: "found" | "no-result" }>;
const cache = new Map<string, { expires: number; value: Cacheable }>();

const cacheKey = (query: string) => `wiktionary|${query.trim().toLowerCase().split(/\s+/).join(" ")}`;

export function clearLexicalFallbackCache(): void {
  cache.clear();
}

async function fallbackLookup(query: string, timeoutMs: number | undefined): Promise<{ result: WiktionaryLookup; cache: "hit" | "miss" }> {
  const key = cacheKey(query);
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return { result: hit.value, cache: "hit" };

  const result = await lookupWiktionary(query, timeoutMs === undefined ? {} : { timeoutMs });
  // Only answers the provider actually gave are cached. A timeout or outage is never cached.
  if (result.status !== "failed") {
    if (cache.size >= CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
    cache.set(key, { expires: Date.now() + (result.status === "found" ? FOUND_TTL_MS : NO_RESULT_TTL_MS), value: result });
  }
  return { result, cache: "miss" };
}

/**
 * Look the exact learner query up. The query is never shortened, split or concatenated: "urban heat
 * island" is not looked up as "heat island", and "green space" is not turned into "greenspace" unless
 * the provider itself links them (verified).
 *
 * Throws if Merriam-Webster itself fails (not configured, network): that is not a "not found".
 */
export async function lookupLexicalCandidates(query: string, deps: LexicalLookupDeps = {}): Promise<LexicalLookupResult> {
  const mwLookup = deps.mwLookup ?? lookupDictionaryForm;
  return lookupLexicalCandidatesFromMw(query, await mwLookup(query), deps);
}

/**
 * The same decision for a caller that already holds the MW result (Reading's form lookup), so MW is not asked twice.
 * MW usable -> MW candidates and Wiktionary is never called. Otherwise the gap fallback, exactly as above.
 */
export async function lookupLexicalCandidatesFromMw(query: string, mwResult: DictionaryLookupResult, deps: LexicalLookupDeps = {}): Promise<LexicalLookupResult> {
  const outcome = classifyMw(mwResult);

  if (outcome === "usable" && "entries" in mwResult) {
    const candidates = candidatesFromMwEntries(query, mwResult.entries);
    if (candidates.length > 0) return { status: "found", provider: "merriam-webster", candidates, trace: { mw: outcome, fallback: "not-needed" } };
  }

  // MW has no independent meaning (not found, or only an undefined run-on): eligible for fallback.
  const mwOutcome: MwOutcome = outcome === "usable" ? "not-found" : outcome;
  if (!isWiktApiFallbackEnabled()) return { status: "no-result", trace: { mw: mwOutcome, fallback: "disabled" } };

  const { result, cache: cacheState } = await fallbackLookup(query, deps.wiktTimeoutMs);
  const trace: LexicalTrace = { mw: mwOutcome, fallback: "attempted", cache: cacheState };
  if (result.status === "found") return { status: "found", provider: "wiktionary", candidates: result.candidates, trace };
  if (result.status === "failed") return { status: "fallback-failed", reason: result.reason, trace };
  return { status: "no-result", trace };
}
