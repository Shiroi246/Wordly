/**
 * Wiktionary as the FALLBACK lexical source for Reading. Merriam-Webster is always primary: this is
 * consulted only when MW has no saveable lexical unit (see `discoverLexicalUnits`).
 *
 * The content is English Wiktionary (CC BY-SA 4.0), structured by Wiktextract and distributed by
 * Kaikki.org. V1 reads a small bounded subset (`@/data/lexical-sources/wiktionary-subset`), not the
 * dump and not a live service. Glosses are never rewritten and nothing is generated.
 *
 * What this adapter does:
 * - indexes each usable entry by headword and by the forms the SOURCE lists for it ("green space" is
 *   listed under "greenspace", "green roofs" under "green roof"); nothing is guessed or concatenated;
 * - keeps only real definitions: alternative-form and inflected-form pointers, and cross-reference
 *   notes ("see move, around"), are not senses;
 * - gives every sense a deterministic source-specific id, and converts entries into the same
 *   `DictionaryEntry` shape the contextual resolver already ranks, with provenance on each sense.
 *
 * Server-side only (it reads the data subset).
 */

import type { SenseSource } from "@/types/dictionary";
import { WIKTIONARY_SUBSET } from "@/data/lexical-sources/wiktionary-subset";
import { WIKTIONARY_SHORT_GLOSSES } from "@/data/lexical-sources/wiktionary-short-glosses";
import { enrichDictionaryEntries } from "./enrichment";
import type { LexicalCandidate } from "./lexical-candidate";
import { wiktionaryUrl } from "./wiktionary";
import type { DictionaryEntry, DictionaryMeaning } from "./mw";

// --- shape of the subset (a whitelist of Wiktextract fields) ---------------------------------
export interface WiktionaryForm { form: string; tags?: string[] }
export interface WiktionarySense { glosses: string[]; tags?: string[]; alt_of?: { word?: string }[]; form_of?: { word?: string }[] }
export interface WiktionaryEntry { word: string; pos: string; url: string; kaikki: string; forms: WiktionaryForm[]; senses: WiktionarySense[] }
export interface WiktionarySubset {
  source: { name: string; edition: string; extractedBy: string; distributedBy: string; capturedAt: string; license: string; licenseUrl: string };
  /** Targets checked against the source and found absent (not authored). */
  verifiedAbsent: { word: string; kaikki: string; httpStatus: number }[];
  entries: WiktionaryEntry[];
}

// --- what counts as a sense ---------------------------------------------------------------
const POINTER_TAGS = new Set(["alt-of", "form-of", "alternative"]);
/** A cross-reference note, not a definition: "Used other than figuratively or idiomatically: see move, around." */
const CROSS_REFERENCE = /(?:^|:\s)see\s/i;
/** Wiktionary's own marker that the entry is idiomatic/figurative only and the literal use is just the separate words. */
const NON_IDIOMATIC_USE = /^used other than figuratively or idiomatically/i;

const glossOf = (sense: WiktionarySense) => sense.glosses.join(" — ").trim();

function isPointer(sense: WiktionarySense): boolean {
  return Boolean(sense.alt_of?.length || sense.form_of?.length || sense.tags?.some((tag) => POINTER_TAGS.has(tag)));
}

export function isUsableSense(sense: WiktionarySense): boolean {
  const gloss = glossOf(sense);
  return gloss.length > 0 && !isPointer(sense) && !CROSS_REFERENCE.test(gloss);
}

// --- identity ------------------------------------------------------------------------------
/** 32-bit FNV-1a as 8 hex digits: deterministic, dependency-free, and the same in Node and the browser. */
function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/**
 * Wiktextract supplies no sense id (checked: no `senseid`/`id` on any sense), so the id is derived from
 * stable source data: wikt:{headword, spaces as hyphens}:{part of speech}:{hash of the normalised gloss}.
 * The position in the entry is deliberately NOT part of it, so reordering senses never changes an id.
 * Limits: an edit to the gloss text on Wiktionary changes the id; two identical glosses in one entry and
 * part of speech get a numeric suffix.
 */
export function wiktionarySenseIds(entry: WiktionaryEntry): Map<WiktionarySense, string> {
  const ids = new Map<WiktionarySense, string>();
  const used = new Set<string>();
  for (const sense of entry.senses) {
    if (!isUsableSense(sense)) continue;
    const base = `wikt:${entry.word.toLowerCase().split(" ").join("-")}:${entry.pos}:${fnv1a(glossOf(sense).toLowerCase().split(/\s+/).join(" "))}`;
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    ids.set(sense, id);
  }
  return ids;
}

// --- lookup -------------------------------------------------------------------------------
export interface FallbackMatch {
  /** The source entry's headword: the canonical lexical unit. */
  canonical: string;
  /** How the surface matched: the headword itself, or a form the source lists for the entry. */
  kind: "headword" | "form";
  /** Expressions the source says this entry abbreviates or varies (alt-of / form-of targets). */
  pointsTo: string[];
  /** The entry says its non-idiomatic use is just the separate words, so the unit needs context evidence. */
  needsContext: boolean;
}

export interface FallbackSource {
  /** Source entries whose headword or listed form is exactly `surface` (lowercase words, single spaces). */
  find(surface: string): FallbackMatch[];
  /** The source entry for a canonical headword, in the shape the contextual resolver ranks. */
  entries(canonical: string): DictionaryEntry[];
}

const norm = (text: string) => text.trim().toLowerCase().split(/\s+/).join(" ");

export function createWiktionaryFallback(subset: WiktionarySubset = WIKTIONARY_SUBSET): FallbackSource {
  const usable = subset.entries.filter((entry) => entry.senses.some(isUsableSense));
  const index = new Map<string, FallbackMatch[]>();
  const add = (surface: string, match: FallbackMatch) => {
    const list = index.get(surface) ?? [];
    if (!list.some((item) => item.canonical === match.canonical)) list.push(match);
    index.set(surface, list);
  };
  for (const entry of usable) {
    const pointsTo = Array.from(new Set(entry.senses.flatMap((s) => [...(s.alt_of ?? []), ...(s.form_of ?? [])]).map((p) => norm(p.word ?? "")).filter(Boolean)));
    const needsContext = entry.senses.some((s) => NON_IDIOMATIC_USE.test(glossOf(s)));
    const base = { canonical: entry.word, pointsTo, needsContext };
    add(norm(entry.word), { ...base, kind: "headword" });
    for (const form of entry.forms) if (norm(form.form) !== norm(entry.word)) add(norm(form.form), { ...base, kind: "form" });
  }

  const sourceOf = (entry: WiktionaryEntry): SenseSource => ({ provider: "wiktionary", entry: entry.word, url: entry.url, license: subset.source.license, licenseUrl: subset.source.licenseUrl });

  return {
    find: (surface) => index.get(norm(surface)) ?? [],
    entries(canonical) {
      return usable
        .filter((entry) => norm(entry.word) === norm(canonical))
        .map((entry): DictionaryEntry => {
          const ids = wiktionarySenseIds(entry);
          const meanings: DictionaryMeaning[] = entry.senses
            .filter((sense) => ids.has(sense))
            .map((sense) => {
              const id = ids.get(sense)!;
              // `definition` is the verbatim source gloss; `shortGloss` is Wordly-authored support, kept separate.
              return { id, source: sourceOf(entry), definition: glossOf(sense), ...(WIKTIONARY_SHORT_GLOSSES[id] ? { shortGloss: WIKTIONARY_SHORT_GLOSSES[id] } : {}), examples: [] };
            });
          return { word: entry.word, partOfSpeech: entry.pos, pronunciation: null, audio: null, inflections: entry.forms.map((f) => f.form), meanings };
        });
    },
  };
}

export const WIKTIONARY_FALLBACK: FallbackSource = createWiktionaryFallback();

/** Provider POS name back to the Wiktextract code, so a live sense gets the same id a subset entry for it would. */
const POS_CODE: Record<string, string> = { adjective: "adj", adverb: "adv", preposition: "prep", conjunction: "conj", pronoun: "pron", interjection: "intj", determiner: "det", numeral: "num", "proper noun": "name", "prepositional phrase": "prep_phrase" };

/**
 * Entries for senses a LIVE Wiktionary lookup returned for an MW gap (see `lexical-lookup.ts`). Identity is the same
 * deterministic scheme as the bounded subset: wikt:{headword}:{pos}:{hash of the normalised source gloss}, via
 * `wiktionarySenseIds`. The gloss stays the verbatim source gloss, never rewritten; attribution is the same as the
 * subset's. Availability only: nothing here says which sense the sentence uses. Vietnamese is added through the
 * usual exact-sense enrichment, attached to each sense separately.
 */
export async function entriesFromWiktionaryCandidates(candidates: LexicalCandidate[]): Promise<DictionaryEntry[]> {
  const groups = new Map<string, WiktionaryEntry>();
  const displayPos = new Map<WiktionaryEntry, string>();
  const exampleOf = new Map<object, string>();
  for (const c of candidates) {
    const pos = POS_CODE[c.partOfSpeech] ?? c.partOfSpeech;
    const key = `${c.headword.toLowerCase()}|${pos}`;
    const group = groups.get(key) ?? { word: c.headword, pos, url: wiktionaryUrl(c.headword), kaikki: "", forms: [], senses: [] };
    // The sense object is the identity `wiktionarySenseIds` keys on; its source example travels with it, so an example
    // can never be aligned by headword or move to a sibling sense.
    const sense = { glosses: [c.definition] };
    group.senses.push(sense);
    if (c.example?.trim()) exampleOf.set(sense, c.example.trim());
    groups.set(key, group);
    displayPos.set(group, c.partOfSpeech);
  }
  const entries = [...groups.values()].map((entry): DictionaryEntry => {
    const ids = wiktionarySenseIds(entry);
    const source: SenseSource = { provider: "wiktionary", entry: entry.word, url: entry.url, license: WIKTIONARY_SUBSET.source.license, licenseUrl: WIKTIONARY_SUBSET.source.licenseUrl };
    const meanings: DictionaryMeaning[] = entry.senses
      .filter((sense) => ids.has(sense))
      .map((sense) => ({ id: ids.get(sense)!, source, definition: glossOf(sense), examples: exampleOf.has(sense) ? [exampleOf.get(sense)!] : [] }));
    return { word: entry.word, partOfSpeech: displayPos.get(entry) ?? entry.pos, pronunciation: null, audio: null, inflections: [], meanings };
  }).filter((entry) => entry.meanings.length > 0);
  return enrichDictionaryEntries(entries, "wiktionary");
}

/**
 * The fallback entry for a canonical unit WITH Vietnamese learning support, through the same exact-sense
 * enrichment boundary as Merriam-Webster senses. The English `definition` stays the verbatim source gloss
 * and the `source` attribution stays attached to it; the Vietnamese is Wordly support, not Wiktionary text.
 * Senses of one headword are enriched as separate, indexed senses, so they can never share one translation.
 */
export async function lookupFallbackEntries(canonical: string): Promise<DictionaryEntry[]> {
  return enrichDictionaryEntries(WIKTIONARY_FALLBACK.entries(canonical), "wiktionary");
}
