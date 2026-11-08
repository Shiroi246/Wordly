/**
 * Provider-neutral lexical candidate: one provider sense, as returned by a lexical source.
 *
 * This is NOT a saved Wordly meaning. A candidate carries its provider's identity and provenance;
 * a saved meaning will later be its own Wordly-owned object. Candidates from different providers
 * are never merged or aligned: each keeps its own inventory.
 *
 * Server-side only for now (nothing in the learner UI imports it).
 */

import type { DictionaryEntry } from "./mw";
import { flattenSenses } from "@/lib/reading/context-sense";

export type LexicalProvider = "merriam-webster" | "wiktionary";

export interface LexicalProvenance {
  /** Human-readable source name, for later attribution. */
  source: string;
  /** Page of the source lexical item, when it can be constructed safely. */
  url?: string;
  /** License identifier, only where documented evidence supports it. */
  license?: string;
}

export interface LexicalCandidate {
  /** Which provider this sense came from. Always explicit. */
  provider: LexicalProvider;
  /**
   * The provider's own id for this sense, when it has one. For Merriam-Webster this is the existing
   * `mw:` id (unchanged); Wiktionary supplies none, so none is invented.
   */
  sourceSenseId?: string;
  /** Exactly what the learner asked for. Never shortened or rewritten. */
  surfaceForm: string;
  /** The lexical item this sense belongs to. Differs from `surfaceForm` only through a verified link. */
  headword: string;
  partOfSpeech: string;
  /** The provider's gloss, kept faithful (not rewritten). */
  definition: string;
  example?: string;
  /** Provider labels kept for later ranking (register, region, domain). */
  labels?: string[];
  /** How `headword` relates to `surfaceForm`, when the provider linked them and the link was verified. */
  relationship?: { kind: "alt-of" | "form-of"; verified: true };
  provenance: LexicalProvenance;
}

export const MW_PROVENANCE: LexicalProvenance = { source: "Merriam-Webster Learner's Dictionary" };

/**
 * Adapt existing parsed Merriam-Webster entries to candidates. Ids come from the same rule the
 * Dictionary and Reading already use (`flattenSenses`), so existing `mw:` ids are preserved exactly.
 * Homographs that do not list the queried form are not candidates.
 */
export function candidatesFromMwEntries(surfaceForm: string, entries: DictionaryEntry[]): LexicalCandidate[] {
  return flattenSenses(entries)
    .filter((sense) => sense.formMatch !== false && sense.definition.trim().length > 0)
    .map((sense) => ({
      provider: "merriam-webster" as const,
      sourceSenseId: sense.id,
      surfaceForm,
      headword: sense.lemma,
      partOfSpeech: sense.partOfSpeech,
      definition: sense.definition,
      ...(sense.example ? { example: sense.example } : {}),
      provenance: MW_PROVENANCE,
    }));
}
