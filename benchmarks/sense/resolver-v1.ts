/**
 * Contextual sense resolution for the Reading prototype.
 *
 * Given a clicked word, the sentence it sits in and the dictionary entries
 * already resolved to its lemma, pick the ONE sense that best fits that use and
 * list the remaining senses as alternatives.
 *
 * The Reading UI depends only on `ContextSenseResolver` / `resolveContextSense`.
 * This deterministic implementation (part-of-speech cues, sentence/definition
 * overlap, a few controlled-passage hints) can be replaced by a smarter one
 * without touching the UI.
 */

import type { DictionaryEntry } from "@/lib/dictionary/mw";

/** One exact dictionary sense: word + part of speech + position. */
export interface ReadingSense {
  /** Same scheme as the Dictionary page: mw:{lemma}:{pos}:{position in POS group}. */
  id: string;
  lemma: string;
  partOfSpeech: string;
  definition: string;
  definitionVi?: string;
  /** A dictionary example sentence for this sense, when one exists. */
  example?: string;
}

export interface ContextSenseInput {
  /** The word exactly as clicked, e.g. "measures". */
  surface: string;
  /** The Reading sentence containing the click. */
  sentence: string;
  /** Index of the clicked word among the sentence's words (see `sentenceWords`). */
  wordIndex: number;
  /** Exact-headword entries for every lemma the surface form resolved to. */
  entries: DictionaryEntry[];
}

export interface ContextSenseResult {
  primary: ReadingSense;
  /** Other valid senses of the same form; secondary UI only. */
  alternatives: ReadingSense[];
}

export type ContextSenseResolver = (
  input: ContextSenseInput
) => ContextSenseResult | null;

export const WORD_PATTERN = /[A-Za-z]+(?:[-’'][A-Za-z]+)*/g;

export function sentenceWords(sentence: string): string[] {
  return sentence.match(WORD_PATTERN) ?? [];
}

/** Split a paragraph into sentences, keeping trailing whitespace so text re-joins exactly. */
export function splitSentences(paragraph: string): string[] {
  return paragraph.match(/[^.!?]+(?:[.!?]+|$)\s*/g) ?? [paragraph];
}

export function cleanSenseDefinition(definition: string): string {
  const cleaned = definition.replace(/\s+(?:see also|compare)\b.*$/i, "").trim();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/** Flatten entries into senses with ids identical to the Dictionary page's. */
export function flattenSenses(entries: DictionaryEntry[]): ReadingSense[] {
  const counts = new Map<string, number>();
  return entries.flatMap((entry) =>
    entry.meanings.map((meaning) => {
      const group = `${entry.word.toLowerCase()}:${entry.partOfSpeech}`;
      const position = (counts.get(group) ?? 0) + 1;
      counts.set(group, position);
      const sense: ReadingSense = {
        id: `mw:${group}:${position}`,
        lemma: entry.word.toLowerCase(),
        partOfSpeech: entry.partOfSpeech,
        definition: cleanSenseDefinition(meaning.definition),
      };
      if (meaning.definitionVi) sense.definitionVi = meaning.definitionVi;
      if (meaning.examples[0]) sense.example = meaning.examples[0];
      return sense;
    })
  );
}

// --- Part of speech from the words around the click -------------------------

const DETERMINERS = new Set("a an the this that these those such some many any its their his her our my your more most few several other another no each every both".split(" "));
const MODALS = new Set("can could may might must shall should will would".split(" "));
const BE_HAVE = new Set("is are was were be been being am has have had".split(" "));
const PREPOSITIONS = new Set("of in on at by for with from into onto about over under between among through during against toward towards".split(" "));
const LINKING = new Set("is are was were be been being has have had do does did".split(" "));

type PosScores = Record<string, number>;

function inferPartOfSpeech(surface: string, before: string[], after: string[]): PosScores {
  const scores: PosScores = {};
  const add = (pos: string, amount: number) => { scores[pos] = (scores[pos] ?? 0) + amount; };
  const prev = before[before.length - 1]?.toLowerCase();
  const prev2 = before[before.length - 2]?.toLowerCase();
  const next = after[0]?.toLowerCase();
  const lower = surface.toLowerCase();

  if (prev && DETERMINERS.has(prev)) { add("noun", 3); add("adjective", 1); }
  if (prev === "to" || (prev && MODALS.has(prev))) add("verb", 3);
  if (prev && PREPOSITIONS.has(prev)) { add("noun", 2); add("adjective", 0.5); }
  if (prev && BE_HAVE.has(prev)) {
    if (/(?:ed|en|n)$/.test(lower)) { add("verb", 2); add("adjective", 1); } else add("adjective", 1);
  }
  // "introduced measures": the previous word is a past-tense verb, so this is its object.
  if (prev && /ed$/.test(prev) && !BE_HAVE.has(prev2 ?? "") && !DETERMINERS.has(prev)) add("noun", 2);
  // "such charges may affect": a noun subject is followed by a modal or auxiliary.
  if (next && (MODALS.has(next) || LINKING.has(next))) add("noun", 2);
  // "cycling and walking.": a coordinated -ing form closing the sentence reads as a noun.
  if (/ing$/.test(lower) && (next === undefined || prev === "and" || prev === "or")) add("noun", 1.5);
  if (/ing$/.test(lower)) add("verb", 0.5);
  if (lower.endsWith("ly") && lower.length > 4) add("adverb", 3);
  return scores;
}

// --- Controlled-passage hints ------------------------------------------------

interface SenseHint {
  lemma: string;
  partOfSpeech: string;
  /** Text the chosen definition must contain (case-insensitive). Ignored when `senseId` is set. */
  definitionIncludes: string;
  /** Exact sense id to choose; preferred over wording, which a dictionary update could change. */
  senseId?: string;
  /** When set, the hint only applies if the clicked word is directly followed by this word. */
  nextWord?: string;
}

/**
 * Known contextual mappings for the Urban Transport reading, where plain
 * overlap cannot tell the senses apart. A hint only applies when the sentence's
 * part-of-speech cues do not contradict it.
 */
const SENSE_HINTS: SenseHint[] = [
  { lemma: "measure", partOfSpeech: "noun", definitionIncludes: "an action planned or taken" },
  { lemma: "transport", partOfSpeech: "noun", definitionIncludes: "the act or process of moving" },
  { lemma: "introduce", partOfSpeech: "verb", definitionIncludes: "begin to be used for the first time" },
  { lemma: "charge", partOfSpeech: "noun", definitionIncludes: "an amount of money that someone asks for" },
  { lemma: "charge", partOfSpeech: "verb", definitionIncludes: "ask for money" },
  { lemma: "adopt", partOfSpeech: "verb", definitionIncludes: "begin to use or have" },
  { lemma: "cycle", partOfSpeech: "verb", definitionIncludes: "ride a bicycle" },
  { lemma: "dedicated", partOfSpeech: "adjective", definitionIncludes: "used only for one particular purpose" },
  { lemma: "planner", partOfSpeech: "noun", definitionIncludes: "plan the growth and development" },
  { lemma: "critic", partOfSpeech: "noun", definitionIncludes: "disapproves of someone" },
  { lemma: "discourage", partOfSpeech: "verb", definitionIncludes: "try to make people not want to do" },
  { lemma: "contribute", partOfSpeech: "verb", definitionIncludes: "help to cause something to happen", senseId: "mw:contribute:verb:2", nextWord: "to" },
];

// --- Overlap scoring -----------------------------------------------------------

const STOPWORDS = new Set("a an the and or but of to in on at by for with from as is are was were be been it its this that these those they their them he she his her we our you your not no than then so such also may can will would could should have has had do does did which who whom whose what when where how into onto about over more most one something someone people used make makes thing things way part"
  .split(" "));

function contentStems(text: string): Set<string> {
  return new Set(
    (text.toLowerCase().match(/[a-z]+/g) ?? [])
      .filter((word) => word.length > 3 && !STOPWORDS.has(word))
      .map((word) => word.slice(0, 5))
  );
}

function overlapScore(sentenceStems: Set<string>, sense: ReadingSense): number {
  const senseStems = contentStems(sense.definition);
  let shared = 0;
  for (const stem of sentenceStems) if (senseStems.has(stem)) shared += 1;
  return shared;
}

export const resolveContextSense: ContextSenseResolver = ({ surface, sentence, wordIndex, entries }) => {
  const senses = flattenSenses(entries);
  if (senses.length === 0) return null;

  const words = sentenceWords(sentence);
  const surfaceLower = surface.toLowerCase();
  const index = words[wordIndex]?.toLowerCase() === surfaceLower ? wordIndex : words.findIndex((w) => w.toLowerCase() === surfaceLower);
  const before = index >= 0 ? words.slice(0, index) : [];
  const after = index >= 0 ? words.slice(index + 1) : [];

  const posScores = inferPartOfSpeech(surface, before, after);
  const topPos = Math.max(0, ...senses.map((sense) => posScores[sense.partOfSpeech] ?? 0));
  // The word itself is excluded so a sense is not rewarded for repeating the headword.
  const sentenceStems = contentStems(words.filter((_, i) => i !== index).join(" "));

  let best = 0;
  let bestScore = -Infinity;
  senses.forEach((sense, i) => {
    const score = (posScores[sense.partOfSpeech] ?? 0) * 2 + overlapScore(sentenceStems, sense) * 0.75 - i * 0.2;
    if (score > bestScore) { best = i; bestScore = score; }
  });

  for (const hint of SENSE_HINTS) {
    const hinted = senses.findIndex((sense) =>
      sense.lemma === hint.lemma &&
      sense.partOfSpeech === hint.partOfSpeech &&
      (hint.senseId ? sense.id === hint.senseId : sense.definition.toLowerCase().includes(hint.definitionIncludes))
    );
    const nextOk = hint.nextWord === undefined || after[0]?.toLowerCase() === hint.nextWord;
    if (hinted >= 0 && nextOk && (posScores[hint.partOfSpeech] ?? 0) >= topPos) { best = hinted; break; }
  }

  const primary = senses[best];
  const others = senses.filter((_, i) => i !== best);
  // Same part of speech first: they are the most plausible "other" readings.
  const alternatives = [
    ...others.filter((sense) => sense.partOfSpeech === primary.partOfSpeech),
    ...others.filter((sense) => sense.partOfSpeech !== primary.partOfSpeech),
  ];
  return { primary, alternatives };
};
