/**
 * Wordly Dictionary API v1 — Merriam-Webster Learner's Dictionary adapter.
 *
 * Server-side only. Calls the Merriam-Webster Learner's API using
 * MERRIAM_WEBSTER_API_KEY and normalizes the response into a small
 * Wordly-friendly shape.
 *
 * The API key never leaves the server and is never logged.
 */

import type { SenseSource } from "@/types/dictionary";
import { prefetchCollocations } from "./datamuse";
import { enrichDictionaryEntries } from "./enrichment";
import { newIdCounters, placeMeanings } from "./note-senses";

interface MerriamHeadword {
  hw: string;
  prs?: Array<{
    ipa?: string;
    sound?: {
      audio?: string;
    };
  }>;
}

interface MerriamMeta {
  id: string;
  "app-shortdef"?: {
    def?: string[];
  };
}

interface MerriamEntry {
  meta: MerriamMeta;
  hwi: MerriamHeadword;
  fl: string;
  gram?: string;
  ins?: unknown;
  def?: unknown;
  dros?: unknown;
  uros?: unknown;
}

type Json = Record<string, unknown>;

export interface DictionaryMeaning {
  /**
   * Explicit exact-sense id. Set only where the id cannot be derived from this entry's
   * position: a phrasal verb returned on its own keeps the id it has on its parent verb.
   */
  id?: string;
  /** Set only for a sense from the fallback source (not MW); carries its provenance and license. */
  source?: SenseSource;
  /** Wordly-authored learner-facing gloss for a fallback sense. Separate from `definition` (the verbatim source text). */
  shortGloss?: string;
  definition: string;
  /** Real MW example sentences for this sense (a few at most; the UI shows one). */
  examples: string[];
  /** Short grammar pattern MW attaches to the sense, e.g. "usually + of". */
  grammar?: string;
  /** Learner usage guidance MW attaches to the sense. */
  usageNotes?: string[];
  /** Phrasal verb this sense belongs to, e.g. "amount to". */
  phrase?: string;
  phraseType?: string;
  /** Vietnamese explanation of this sense; optional until enrichment exists. */
  definitionVi?: string;
  /** Sense-specific synonyms; empty or missing means none are offered. */
  synonyms?: string[];
}

export interface DictionaryEntry {
  word: string;
  partOfSpeech: string;
  pronunciation: string | null;
  audio: string | null;
  /** Grammar label for the entry, e.g. "count". */
  grammar?: string;
  /** Inflected forms, e.g. amounts, amounted, amounting. */
  inflections: string[];
  meanings: DictionaryMeaning[];
  /**
   * Senses MW defines only inside a usage or sense note ("used to describe what often happens ..."). Kept apart from
   * `meanings` because exact-sense ids are positional over `meanings`; see `note-senses.ts`. Absent when there are none.
   */
  noteSenses?: DictionaryMeaning[];
  /**
   * Undefined run-on entries: derived words MW lists under this entry with no
   * definition of their own (e.g. "availability" under "available").
   */
  derivatives?: DerivedForm[];
  /** Multi-word idioms this entry lists (phrase text only, for recognising them in running text). */
  idioms?: string[];
  /**
   * Set when this entry is a defined run-on (an expression MW defines under another entry,
   * e.g. "rather than" under "rather"). It is its own lexical item with MW's own senses; it is
   * returned only for an explicit phrase lookup, never as part of the parent word.
   */
  definedRunOn?: { parent: string; parentPartOfSpeech: string; phrasalVerb?: boolean };
  /**
   * Set only by form lookup (Reading): whether this entry's headword or
   * inflections include the clicked form. Entries that do not (e.g. the noun
   * "limit" for the form "limited") are homographs, not candidates.
   */
  formMatch?: boolean;
}

/** A run-on (derived) word from an MW entry. MW gives it no definition. */
export interface DerivedForm {
  word: string;
  partOfSpeech: string;
  grammar?: string;
  pronunciation: string | null;
  audio: string | null;
  /** Real MW example sentences showing this derived word. */
  examples: string[];
}

/** Where a derived word was found: it has no meaning of its own in the dictionary. */
export interface DerivedFormMatch extends DerivedForm {
  parent: { word: string; partOfSpeech: string };
}

export interface DictionaryNotFound {
  notFound: true;
  word: string;
  suggestions: string[];
  /** Set when the word is not an entry but is a run-on of another entry. */
  derived?: DerivedFormMatch;
}

export interface DictionaryFound {
  entries: DictionaryEntry[];
  /** Page-level phrases such as "large amount"; empty when none are useful. */
  collocations: string[];
}

export type DictionaryLookupResult = DictionaryFound | DictionaryNotFound;

const LEARNERS_API_BASE =
  "https://www.dictionaryapi.com/api/v3/references/learners/json";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMerriamEntry(value: unknown): value is MerriamEntry {
  if (!isPlainObject(value)) return false;
  const entry = value as unknown as MerriamEntry;
  return (
    typeof entry.meta?.id === "string" ||
    typeof entry.hwi?.hw === "string"
  );
}

/**
 * Return the learner-facing headword.
 * meta.id may carry a homograph suffix such as ":1"; hwi.hw may carry "*"
 * syllable markers. Prefer meta.id, fall back to cleaned hwi.hw.
 */
function cleanHeadword(entry: MerriamEntry): string {
  const metaId = entry.meta?.id ?? "";
  const base = metaId.split(":")[0]?.trim();
  if (base) return base;

  return (entry.hwi?.hw ?? "").replace(/\*/g, "").trim();
}

/** Strip Merriam-Webster markup tokens, keeping the words inside formatting tags. */
function cleanDefinition(raw: string): string {
  return raw
    .replace(/^\s*\{bc\}\s*/, "")
    .replace(/\{bc\}/g, ": ")
    .replace(/\{ldquo\}/g, "“")
    .replace(/\{rdquo\}/g, "”")
    .replace(/\{(?:a_link|d_link|i_link|et_link|mat|sx|dxt)\|([^|}]*)[^}]*\}/g, "$1")
    .replace(/\{[^}]*\}/g, "")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** Collect cleaned `t` strings from a MW `vis` array. */
function visExamples(vis: unknown): string[] {
  return asArray(vis)
    .map((item) => (isPlainObject(item) ? item.t : undefined))
    .filter((t): t is string => typeof t === "string")
    .map(cleanDefinition)
    .filter(Boolean);
}

/** Join the "text" segments of a MW paragraph-like array (`pt`, `uns` group). */
function textSegments(segments: unknown): string {
  return cleanDefinition(
    asArray(segments)
      .map((segment) =>
        Array.isArray(segment) &&
        segment[0] === "text" &&
        typeof segment[1] === "string"
          ? segment[1]
          : ""
      )
      .join(" ")
  );
}

const MAX_EXAMPLES = 3;

/** Example sentences inside a MW note group (`uns` groups and `snote`). */
function noteExamples(segments: unknown): string[] {
  return asArray(segments).flatMap((segment) =>
    Array.isArray(segment) && segment[0] === "vis" ? visExamples(segment[1]) : []
  );
}

/**
 * Turn one MW sense object into a Wordly meaning, or null when unusable.
 *
 * `runOn` reads a defined run-on's sense more fully. MW writes many idiom definitions
 * only inside a usage note (`uns`: "used to say ...") or a sense note (`snote`: "If you
 * ..., you ..."), with the examples inside those notes. Entry senses keep the original
 * reading so no existing sense id changes.
 */
function parseSense(sense: Json, runOn = false): DictionaryMeaning | null {
  let definition = "";
  const examples: string[] = [];
  let grammar: string | undefined;
  let noteDefinition = "";

  for (const part of asArray(sense.dt)) {
    if (!Array.isArray(part)) continue;
    const [kind, value] = part;
    if (kind === "text" && typeof value === "string") {
      // A run-on listed under a second headword is sometimes only a pointer ("{dx}see human{/dx}").
      if (runOn && /^\s*\{dx\}[\s\S]*\{\/dx\}\s*$/.test(value)) continue;
      definition = cleanDefinition(`${definition} ${value}`);
    } else if (kind === "vis") {
      examples.push(...visExamples(value));
    } else if (kind === "uns") {
      if (!grammar) {
        // Usage-note group such as "usually + of"; keep only its short text.
        const note = asArray(value)
          .map((group) => textSegments(group))
          .find(Boolean);
        if (note) grammar = note;
      }
      if (runOn) for (const group of asArray(value)) examples.push(...noteExamples(group));
    } else if (kind === "snote" && runOn) {
      const text = cleanDefinition(
        asArray(value)
          .map((segment) => (Array.isArray(segment) && segment[0] === "t" && typeof segment[1] === "string" ? segment[1] : ""))
          .join(" ")
      );
      if (text && !noteDefinition) noteDefinition = text;
      examples.push(...noteExamples(value));
    }
  }

  if (runOn && !definition) {
    // The definition lives in the usage note or the sense note; it is then not also a grammar note.
    if (grammar) {
      definition = grammar;
      grammar = undefined;
    } else {
      definition = noteDefinition;
    }
  }
  if (!definition) return null;

  const usageNotes = asArray(sense.usages)
    .map((usage) => (isPlainObject(usage) ? textSegments(usage.pt) : ""))
    .filter(Boolean);

  const meaning: DictionaryMeaning = {
    definition,
    examples: examples.slice(0, MAX_EXAMPLES),
  };
  if (grammar) meaning.grammar = grammar;
  if (usageNotes.length > 0) meaning.usageNotes = usageNotes;
  return meaning;
}

/** Walk a MW `sseq`, tolerating "sense", "bs" and "pseq" wrappers. */
function collectSenses(items: unknown, out: Json[]) {
  for (const item of asArray(items)) {
    if (!Array.isArray(item)) continue;
    const [kind, value] = item;
    if (kind === "sense" && isPlainObject(value)) {
      out.push(value);
    } else if (
      kind === "bs" &&
      isPlainObject(value) &&
      isPlainObject(value.sense)
    ) {
      out.push(value.sense);
    } else if (kind === "pseq") {
      collectSenses(value, out);
    } else if (Array.isArray(kind)) {
      // sseq entries are themselves arrays of [kind, value] pairs.
      collectSenses(item, out);
    }
  }
}

function parseDefBlocks(defBlocks: unknown, runOn = false): DictionaryMeaning[] {
  const senses: Json[] = [];
  for (const block of asArray(defBlocks)) {
    if (isPlainObject(block)) collectSenses(block.sseq, senses);
  }
  return senses
    .map((sense) => parseSense(sense, runOn))
    .filter((meaning): meaning is DictionaryMeaning => meaning !== null);
}

/**
 * Senses whose definition lives ONLY in a usage or sense note. `parseSense` returns null for them as entry senses
 * (no plain definition text), which used to drop them. They are read the way a defined run-on's senses are.
 */
function parseNoteOnlyBlocks(defBlocks: unknown): DictionaryMeaning[] {
  const senses: Json[] = [];
  for (const block of asArray(defBlocks)) {
    if (isPlainObject(block)) collectSenses(block.sseq, senses);
  }
  return senses
    .filter((sense) => parseSense(sense) === null)
    .map((sense) => parseSense(sense, true))
    .filter((meaning): meaning is DictionaryMeaning => meaning !== null);
}

/** The entry's note-only senses (and its phrasal verbs'), minus any whose definition a plain sense already states. */
function parseNoteSenses(entry: MerriamEntry, plain: readonly DictionaryMeaning[]): DictionaryMeaning[] {
  const found = parseNoteOnlyBlocks(entry.def);
  for (const phrase of asArray(entry.dros)) {
    if (!isPlainObject(phrase) || phrase.gram !== "phrasal verb" || typeof phrase.drp !== "string") continue;
    const label = cleanDefinition(phrase.drp);
    for (const meaning of parseNoteOnlyBlocks(phrase.def)) found.push({ ...meaning, phrase: label, phraseType: "phrasal verb" });
  }
  // Source-grounded equivalence only: the same definition text is the same sense, not a second one.
  const known = new Set(plain.map((meaning) => meaning.definition.toLowerCase()));
  return found.filter((meaning) => {
    const key = meaning.definition.toLowerCase();
    if (known.has(key)) return false;
    known.add(key);
    return true;
  });
}

/** Sense-level meanings from the entry's own senses, then its phrasal verbs. */
function parseRichMeanings(entry: MerriamEntry): DictionaryMeaning[] {
  const meanings = parseDefBlocks(entry.def);

  for (const phrase of asArray(entry.dros)) {
    // Idioms are deferred; only explicit phrasal verbs are surfaced.
    if (!isPlainObject(phrase) || phrase.gram !== "phrasal verb") continue;
    if (typeof phrase.drp !== "string") continue;
    const label = cleanDefinition(phrase.drp);
    for (const meaning of parseDefBlocks(phrase.def)) {
      meanings.push({ ...meaning, phrase: label, phraseType: "phrasal verb" });
    }
  }

  return meanings;
}

function parseInflections(ins: unknown): string[] {
  const forms = asArray(ins)
    .map((item) => (isPlainObject(item) ? item.if : undefined))
    .filter((form): form is string => typeof form === "string")
    .map((form) => form.replace(/\*/g, "").trim())
    .filter(Boolean);
  return Array.from(new Set(forms));
}

/** Merriam-Webster pronunciations may already include "/" delimiters. */
function cleanPronunciation(raw: string | undefined): string | null {
  const ipa = raw?.replace(/^\/+|\/+$/g, "").trim();
  return ipa ? ipa : null;
}

/** Build the documented Merriam-Webster audio URL from an audio file name. */
function audioUrl(audio: string | undefined): string | null {
  if (!audio) return null;
  const subdir = audio.startsWith("bix")
    ? "bix"
    : audio.startsWith("gg")
      ? "gg"
      : /^[a-z]/i.test(audio)
        ? audio.charAt(0).toLowerCase()
        : "number";
  return `https://media.merriam-webster.com/audio/prons/en/us/mp3/${subdir}/${encodeURIComponent(audio)}.mp3`;
}

/** Run-on (derived) words MW nests under an entry: "availability" under "available". */
function parseRunOns(uros: unknown): DerivedForm[] {
  const out: DerivedForm[] = [];
  for (const item of asArray(uros)) {
    if (!isPlainObject(item) || typeof item.ure !== "string") continue;
    const word = item.ure.replace(/\*/g, "").trim();
    if (!word) continue;
    const examples = asArray(item.utxt).flatMap((group) =>
      Array.isArray(group) && group[0] === "vis" ? visExamples(group[1]) : []
    );
    const prs = asArray(item.prs).find(isPlainObject);
    const sound = prs && isPlainObject(prs.sound) ? prs.sound : undefined;
    out.push({
      word,
      partOfSpeech: typeof item.fl === "string" ? item.fl : "",
      ...(typeof item.gram === "string" && item.gram ? { grammar: item.gram } : {}),
      pronunciation: cleanPronunciation(prs && typeof prs.ipa === "string" ? prs.ipa : undefined),
      audio: audioUrl(sound && typeof sound.audio === "string" ? sound.audio : undefined),
      examples: examples.slice(0, MAX_EXAMPLES),
    });
  }
  return out;
}

const MAX_IDIOMS = 80;

/** Multi-word idioms (not phrasal verbs, which are parsed as senses) as plain phrase text. */
function parseIdioms(dros: unknown): string[] {
  const phrases: string[] = [];
  for (const phrase of asArray(dros)) {
    if (!isPlainObject(phrase) || phrase.gram === "phrasal verb" || typeof phrase.drp !== "string") continue;
    const text = cleanDefinition(phrase.drp)
      .replace(/\([^)]*\)/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
    const words = text.split(" ");
    if (words.length >= 2 && words.length <= 5) phrases.push(text);
  }
  return Array.from(new Set(phrases)).slice(0, MAX_IDIOMS);
}

function normalizeEntry(entry: MerriamEntry): DictionaryEntry {
  const shortDefs: string[] =
    entry.meta?.["app-shortdef"]?.def?.filter(
      (definition): definition is string => typeof definition === "string"
    ) ?? [];

  const richMeanings = parseRichMeanings(entry);
  // Fall back to the short definitions when rich parsing finds nothing.
  const meanings: DictionaryMeaning[] =
    richMeanings.length > 0
      ? richMeanings
      : shortDefs
          .map(cleanDefinition)
          .filter(Boolean)
          .map((definition) => ({ definition, examples: [] }));

  // Note senses are only added next to real parsed senses. An entry with none falls back to its short definitions
  // above (which already include note definitions), so adding them again would duplicate.
  const noteSenses = richMeanings.length > 0 ? parseNoteSenses(entry, richMeanings) : [];

  return {
    word: cleanHeadword(entry),
    partOfSpeech: entry.fl ?? "",
    pronunciation: cleanPronunciation(entry.hwi?.prs?.[0]?.ipa),
    audio: audioUrl(entry.hwi?.prs?.[0]?.sound?.audio),
    ...(typeof entry.gram === "string" && entry.gram
      ? { grammar: entry.gram }
      : {}),
    inflections: parseInflections(entry.ins),
    meanings,
    ...(noteSenses.length > 0 ? { noteSenses } : {}),
    ...(parseRunOns(entry.uros).length > 0 ? { derivatives: parseRunOns(entry.uros) } : {}),
    ...(parseIdioms(entry.dros).length > 0 ? { idioms: parseIdioms(entry.dros) } : {}),
  };
}

/** Fetch the raw Learner's payload for one word. Throws when unavailable. */
async function fetchLearnersData(word: string): Promise<unknown> {
  const apiKey = process.env.MERRIAM_WEBSTER_API_KEY;
  if (!apiKey) {
    throw new Error("Dictionary service is not configured.");
  }

  const url = `${LEARNERS_API_BASE}/${encodeURIComponent(word)}?key=${apiKey}`;
  // Next caches the upstream response for a day; the key stays server-side.
  const response = await fetch(url, { next: { revalidate: 86400 } });

  if (!response.ok) {
    throw new Error(`Dictionary API responded with status ${response.status}`);
  }

  return response.json();
}

/** Merriam-Webster returns spelling suggestions (string[]) when a word is not found. */
function isSuggestionList(data: unknown): data is string[] {
  return Array.isArray(data) && data.every((item) => typeof item === "string");
}

/** Headword comparison key: case-insensitive, and a hyphen equals a space ("air-conditioning" = "air conditioning"). */
function headwordKey(word: string): string {
  return word.trim().toLowerCase().split("-").join(" ").split(" ").filter(Boolean).join(" ");
}

/** Entries whose headword is exactly the given word; every part of speech is kept. */
function exactHeadwordEntries(data: unknown, word: string): MerriamEntry[] {
  const target = headwordKey(word);
  return (Array.isArray(data) ? data : [data])
    .filter(isMerriamEntry)
    .filter((entry) => headwordKey(cleanHeadword(entry)) === target);
}

const MAX_FORM_LEMMAS = 3;

/** Headwords of single-word entries that are, or list as an inflection, `surface`. */
function inflectedHeadwords(data: unknown, surface: string): string[] {
  const headwords: string[] = [];
  for (const entry of Array.isArray(data) ? data : [data]) {
    if (!isMerriamEntry(entry)) continue;
    const headword = cleanHeadword(entry).toLowerCase();
    if (!headword) continue;
    // A multi-word headword ("green card") is a candidate for "green" only when the
    // learner selected exactly that span ("air conditioning" = "air-conditioning").
    if (/\s/.test(headword) && headwordKey(headword) !== headwordKey(surface)) continue;
    const listed = parseInflections(entry.ins).map((form) => form.toLowerCase());
    if (headwordKey(headword) === headwordKey(surface) || listed.includes(surface)) headwords.push(headword);
  }
  return Array.from(new Set(headwords)).slice(0, MAX_FORM_LEMMAS);
}

/** "student's" → "student". The clicked token stays as written in the Reading. */
function stripPossessive(word: string): string {
  return word.replace(/['’]s$/, "");
}

/**
 * Regular British→American orthographic correspondences. The Learner's
 * Dictionary is US English, so "judgement" or "organisation" is not found.
 * A variant is only tried when the spelling as written has no entry, and only
 * kept if the dictionary then recognises it, so real words ("hour", "promise")
 * are never rewritten.
 */
function americanSpellingVariants(word: string): string[] {
  const rules: Array<[RegExp, string]> = [
    [/our(?=[a-z]*$)/, "or"], // colour, neighbourhood, favourite
    [/is(e|ed|es|ing|ation|ations)$/, "iz$1"], // organise, recognisation
    [/ys(e|ed|es|ing)$/, "yz$1"], // analyse
    [/(centr|metr|theatr|fibr|litr)e(s?)$/, "$1er$2"], // centre, metre
    [/enc(e|es)$/, "ens$1"], // defence, licence
    [/gement(s?)$/, "gment$1"], // judgement
    [/([^l])ll(ed|ing|er|ers)$/, "$1l$2"], // travelled, modelling
    [/^grey/, "gray"],
    [/^programme/, "program"],
    [/^ageing/, "aging"],
  ];
  const variants = new Set<string>();
  for (const [pattern, replacement] of rules) {
    const variant = word.replace(pattern, replacement);
    if (variant !== word) variants.add(variant);
  }
  return Array.from(variants);
}

/**
 * A run-on (derived) word MW lists under another entry, matching `form` or its
 * regular singular ("commuters" → "commuter", a noun run-on of "commute").
 * Run-ons carry no definition; callers must not present the parent's
 * definition as the derived word's own.
 */
function findDerivedForm(data: unknown, form: string): DerivedFormMatch | null {
  const bases = [form];
  if (form.endsWith("ies")) bases.push(`${form.slice(0, -3)}y`);
  if (form.endsWith("es")) bases.push(form.slice(0, -2));
  if (form.endsWith("s")) bases.push(form.slice(0, -1));
  for (const [index, base] of bases.entries()) {
    for (const entry of Array.isArray(data) ? data : [data]) {
      if (!isMerriamEntry(entry)) continue;
      for (const derived of parseRunOns(entry.uros)) {
        if (derived.word.toLowerCase() !== base) continue;
        // Only nouns inflect as plurals; "environmentals" must not match "environmental".
        if (index > 0 && derived.partOfSpeech !== "noun") continue;
        return { ...derived, parent: { word: cleanHeadword(entry), partOfSpeech: entry.fl ?? "" } };
      }
    }
  }
  return null;
}

/** Whether an entry's own headword or inflection list includes the clicked form. */
function entryListsForm(entry: DictionaryEntry, form: string): boolean {
  return headwordKey(entry.word) === headwordKey(form) || entry.inflections.some((item) => item.toLowerCase() === form);
}

/** The spellings a run-on phrase can be selected as: "act on/upon" is "act on" and "act upon". */
function runOnForms(drp: string): string[] {
  const text = cleanDefinition(drp).replace(/\([^)]*\)/g, " ");
  let forms = [""];
  for (const word of text.split(" ").filter(Boolean)) {
    const options = word.split("/").filter(Boolean);
    forms = forms.flatMap((prefix) => options.map((option) => `${prefix} ${option}`.trim()));
    if (forms.length > 8) break;
  }
  return forms.map(headwordKey);
}

/**
 * Defined run-ons (`dros`) of the entries in `data` whose phrase is exactly the selected
 * span. A defined run-on is its own lexical item with MW's own senses, so it is returned as
 * its own entry and is never merged into the parent word's meanings.
 *
 * - Idioms ("rather than"): parsed here, ids `mw:rather-than:phrase:N`.
 * - Phrasal verbs ("point out"): already senses of the parent verb, with ids such as
 *   `mw:point:verb:25`. Those same senses are returned with those same ids, so one sense has
 *   one identity whether it was met in the Dictionary or in a Reading selection.
 */
async function definedRunOnEntries(data: unknown, query: string): Promise<DictionaryEntry[]> {
  const target = headwordKey(query);
  if (!target.includes(" ")) return [];
  const found: DictionaryEntry[] = [];
  for (const raw of Array.isArray(data) ? data : [data]) {
    if (!isMerriamEntry(raw)) continue;
    const parent = cleanHeadword(raw);
    for (const dro of asArray(raw.dros)) {
      if (!isPlainObject(dro) || typeof dro.drp !== "string" || !runOnForms(dro.drp).includes(target)) continue;
      const label = cleanDefinition(dro.drp);
      const provenance = { parent, parentPartOfSpeech: raw.fl ?? "" };

      if (dro.gram === "phrasal verb") {
        // Same position counting as the sense ids the Dictionary page and Reading derive.
        const parentEntries = exactHeadwordEntries(await fetchLearnersData(parent.toLowerCase()), parent).map(normalizeEntry);
        const counters = newIdCounters();
        const meanings: DictionaryMeaning[] = [];
        for (const entry of parentEntries) {
          const group = `${entry.word.toLowerCase().split(" ").join("-")}:${entry.partOfSpeech}`;
          for (const { meaning, id } of placeMeanings(entry, group, group, counters)) {
            if (meaning.phrase !== label) continue;
            const own: DictionaryMeaning = { ...meaning, id };
            delete own.phrase;
            delete own.phraseType;
            meanings.push(own);
          }
        }
        if (meanings.length > 0) {
          found.push({ word: label, partOfSpeech: "phrasal verb", pronunciation: null, audio: null, inflections: [], meanings, definedRunOn: { ...provenance, phrasalVerb: true } });
        }
      } else {
        const meanings = parseDefBlocks(dro.def, true);
        if (meanings.length > 0) {
          found.push({ word: label, partOfSpeech: "phrase", pronunciation: null, audio: null, inflections: [], meanings, definedRunOn: provenance });
        }
      }
    }
  }
  return found;
}

/** Entries for the lemma(s) a form belongs to, each tagged with `formMatch`. */
async function entriesForForm(data: unknown, form: string, enrich = true): Promise<DictionaryEntry[]> {
  const entries: DictionaryEntry[] = [];
  for (const lemma of inflectedHeadwords(data, form)) {
    const lemmaData = headwordKey(lemma) === headwordKey(form) ? data : await fetchLearnersData(lemma);
    const lemmaEntries = exactHeadwordEntries(lemmaData, lemma).map(normalizeEntry);
    // Every homograph of the lemma is returned so sense ids match the Dictionary page,
    // but only those listing the form are candidates (not the noun "limit" for "limited").
    // If none lists it, the inflection data is incomplete: leave the entries untagged.
    const anyMatch = lemmaEntries.some((entry) => entryListsForm(entry, form));
    const tagged = anyMatch
      ? lemmaEntries.map((entry) => ({ ...entry, formMatch: entryListsForm(entry, form) }))
      : lemmaEntries;
    // Enrichment never rejects; it falls back to the MW entries on any failure.
    entries.push(...(enrich ? await enrichDictionaryEntries(tagged) : tagged));
  }
  return entries;
}

/**
 * Resolve a word as it appears in running text (e.g. "measures", "introduced")
 * to the dictionary headword(s) it belongs to, using Merriam-Webster's own
 * inflection data rather than suffix guessing. Returns the exact-headword
 * entries of every matching lemma — the same entries Dictionary lookup returns
 * for that lemma — so saved sense ids stay compatible. Choosing between the
 * senses is left to the caller.
 *
 * When the word is not an entry but MW lists it as a run-on of another entry
 * ("availability" under "available"), the result is not-found with `derived`
 * set: the dictionary knows the word but gives it no meaning of its own.
 */
export async function lookupDictionaryForm(
  surface: string,
  options: { enrich?: boolean } = {}
): Promise<DictionaryLookupResult> {
  const original = stripPossessive(surface.trim().toLowerCase());
  const forms = [original, ...americanSpellingVariants(original)];
  let suggestions: string[] = [];

  for (const [index, form] of forms.entries()) {
    const data = await fetchLearnersData(form);
    if (isSuggestionList(data)) {
      if (index === 0) suggestions = data;
      continue;
    }
    const entries = await entriesForForm(data, form, options.enrich !== false);
    if (entries.length > 0) {
      // Hyphen and space are the same headword key, so a spaced unit ("catch up") exactly matches a hyphenated compound
      // ("catch-up", a noun) and used to return ONLY that, losing the unit's own senses (the phrasal verb defined under
      // "catch"). MW states both, so both are returned: the unit's senses first, the compound after them.
      if (form.includes(" ") && entries.every((entry) => entry.word.includes("-"))) {
        const runOns = await definedRunOnEntries(data, form);
        if (runOns.length > 0) return { entries: [...(options.enrich !== false ? await enrichDictionaryEntries(runOns) : runOns), ...entries], collocations: [] };
      }
      return { entries, collocations: [] };
    }
    // An explicit phrase selection that is a defined run-on ("rather than") of another entry.
    const runOns = await definedRunOnEntries(data, form);
    // Defined run-ons are exact senses too: they take the same exact-sense Vietnamese path as ordinary senses
    // (enrichment keeps each sense's id and English definition; a failure leaves them without Vietnamese).
    if (runOns.length > 0) return { entries: options.enrich !== false ? await enrichDictionaryEntries(runOns) : runOns, collocations: [] };
    const derived = findDerivedForm(data, form);
    if (derived) return { notFound: true, word: surface, suggestions: [], derived };
  }
  return { notFound: true, word: surface, suggestions };
}

/**
 * What MW's response for one word says about multi-word units, for lexical-unit DISCOVERY (Reading).
 * Nothing here is a learning unit by itself:
 *
 * - `lemmas`: the single-word headwords this surface is, or is listed as an inflection of
 *   ("taken" -> "take"). A search aid for matching an inflected surface to a dictionary phrase.
 * - `defined` (Tier 1): multi-word units MW defines: its own multi-word headword ("air-conditioning"),
 *   or a run-on with a definition ("take place", "point out"; "act on/upon" is both "act on" and
 *   "act upon"). They can be looked up as an exact phrase and have real senses.
 * - `mentioned` (Tier 2): expressions MW only lists in `meta.stems` (typically an example phrase,
 *   such as "quality of life" or "as a result"). Evidence that the expression is real, but MW gives
 *   it no sense of its own, so it is never a saveable meaning.
 *
 * Read from the one response for `surface`; no extra request beyond fetching it.
 */
export interface UnitEvidence {
  lemmas: string[];
  defined: string[];
  mentioned: string[];
  /** How MW defines each `defined` unit: whether it is a phrasal verb, and its definitions as MW words them. */
  definitions: Record<string, { phrasalVerb: boolean; glosses: string[] }>;
  /**
   * Spaced spelling variants MW itself lists for a DEFINED entry (`vrs`: "per cent" under "percent", "colour scheme"
   * under "color scheme"), mapped to that entry's headword. MW states they are the same lexical item written
   * differently, so a variant in the sentence is the headword's surface form; the words are not independent.
   */
  variants: Record<string, string>;
  /** The word's OWN senses: the short definitions of its entries (and its lemmas'). Phrases are not included. */
  ownGlosses: string[];
  /** Example sentences of the word's OWN senses (the entry's senses; idioms and run-ons are not included). */
  ownExamples: string[];
}

export async function lookupUnitEvidence(surface: string): Promise<UnitEvidence> {
  const form = stripPossessive(surface.trim().toLowerCase());
  const data = await fetchLearnersData(form);
  if (isSuggestionList(data)) return { lemmas: [], defined: [], mentioned: [], definitions: {}, variants: {}, ownGlosses: [], ownExamples: [] };

  const defined = new Set<string>();
  const definitions: UnitEvidence["definitions"] = {};
  const variants: UnitEvidence["variants"] = {};
  const stems = new Set<string>();
  for (const raw of Array.isArray(data) ? data : [data]) {
    if (!isMerriamEntry(raw)) continue;
    const headword = headwordKey(cleanHeadword(raw));
    if (headword.includes(" ") && asArray(raw.def).length > 0) {
      defined.add(headword);
      definitions[headword] ??= { phrasalVerb: false, glosses: asArray((raw as unknown as Json).shortdef).filter((d): d is string => typeof d === "string").map(cleanDefinition) };
    }
    // A spaced spelling variant of an entry MW defines: the variant is that entry's own surface form.
    if (asArray(raw.def).length > 0) {
      const headword = headwordKey(cleanHeadword(raw));
      for (const variant of asArray((raw as unknown as Json).vrs)) {
        const text = isPlainObject(variant) && typeof variant.va === "string" ? variant.va : "";
        for (const form of runOnForms(text)) {
          if (!form.includes(" ") || form === headword || !/^[a-z' ]+$/.test(form)) continue;
          variants[form] = headword;
          definitions[headword] ??= { phrasalVerb: false, glosses: asArray((raw as unknown as Json).shortdef).filter((d): d is string => typeof d === "string").map(cleanDefinition) };
        }
      }
    }
    for (const dro of asArray(raw.dros)) {
      if (!isPlainObject(dro) || typeof dro.drp !== "string" || asArray(dro.def).length === 0) continue;
      for (const phrase of runOnForms(dro.drp)) {
        if (!phrase.includes(" ")) continue;
        defined.add(phrase);
        definitions[phrase] ??= { phrasalVerb: dro.gram === "phrasal verb", glosses: parseDefBlocks(dro.def, true).map((meaning) => meaning.definition) };
      }
    }
    const metaStems = isPlainObject(raw.meta) ? (raw.meta as Json).stems : undefined;
    for (const stem of asArray(metaStems)) {
      if (typeof stem !== "string") continue;
      for (const phrase of runOnForms(stem)) if (phrase.includes(" ")) stems.add(phrase);
    }
  }
  const lemmas = inflectedHeadwords(data, form).filter((lemma) => !lemma.includes(" "));
  const own = new Set([form, ...lemmas].map(headwordKey));
  const ownGlosses: string[] = [];
  const ownExamples: string[] = [];
  for (const raw of Array.isArray(data) ? data : [data]) {
    if (!isMerriamEntry(raw) || !own.has(headwordKey(cleanHeadword(raw)))) continue;
    for (const gloss of asArray((raw as unknown as Json).shortdef)) if (typeof gloss === "string") ownGlosses.push(cleanDefinition(gloss));
    for (const meaning of parseDefBlocks(raw.def)) ownExamples.push(...(meaning.examples ?? []));
  }
  return {
    lemmas,
    defined: Array.from(defined),
    mentioned: Array.from(stems).filter((phrase) => !defined.has(phrase) && !(phrase in variants)),
    definitions,
    variants,
    ownGlosses,
    ownExamples,
  };
}

/**
 * Look up a word in the Merriam-Webster Learner's Dictionary and normalize
 * the result. Throws when the service is misconfigured or unavailable so the
 * route layer can return a clean server error.
 */
export async function lookupDictionaryWord(
  word: string
): Promise<DictionaryLookupResult> {
  if (!process.env.MERRIAM_WEBSTER_API_KEY) {
    throw new Error("Dictionary service is not configured.");
  }

  // Datamuse starts alongside MW; it never rejects and is only read on success.
  const collocationsFor = prefetchCollocations(word);

  const data = await fetchLearnersData(word);

  // Surface spelling suggestions as a normalized not-found result.
  if (isSuggestionList(data)) {
    return {
      notFound: true,
      word,
      suggestions: data,
    };
  }

  // Merriam-Webster also returns related entries (e.g. "much" or "target" for
  // "amount"). Keep only entries whose headword is exactly the searched word;
  // every matching part of speech is kept.
  const exactEntries = exactHeadwordEntries(data, word).map(normalizeEntry);

  if (exactEntries.length === 0) {
    const runOns = await definedRunOnEntries(data, word);
    if (runOns.length > 0) return { entries: runOns, collocations: [] };
    const derived = findDerivedForm(data, word.trim().toLowerCase());
    return { notFound: true, word, suggestions: [], ...(derived ? { derived } : {}) };
  }

  // Enrichment (Vietnamese definition, synonyms) is slow and secondary; it is
  // served separately by lookupDictionaryEnrichment so core entries return first.
  const collocations = await collocationsFor(
    exactEntries.map((entry) => entry.partOfSpeech)
  );

  return { entries: exactEntries, collocations };
}

/** Enrichment for one meaning, matched to its MW sense by definition text. */
export interface MeaningEnrichment {
  definition: string;
  definitionVi?: string;
  synonyms?: string[];
}

/**
 * Enrichment for the same exact-headword entries lookupDictionaryWord returns,
 * in the same order. Enrichment failure is not an error: unenriched meanings
 * simply carry no extra fields.
 */
export async function lookupDictionaryEnrichment(
  word: string
): Promise<MeaningEnrichment[][]> {
  const data = await fetchLearnersData(word);
  if (isSuggestionList(data)) return [];

  const enriched = await enrichDictionaryEntries(
    exactHeadwordEntries(data, word).map(normalizeEntry)
  );
  return enriched.map((entry) =>
    entry.meanings.map(({ definition, definitionVi, synonyms }) => ({
      definition,
      ...(definitionVi ? { definitionVi } : {}),
      ...(synonyms ? { synonyms } : {}),
    }))
  );
}
