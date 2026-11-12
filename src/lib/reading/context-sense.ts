/**
 * Contextual sense resolution for the Reading prototype.
 *
 * Given a clicked word, the sentence it sits in and the dictionary entries
 * already resolved to its form, decide which ONE exact dictionary sense fits
 * that use, or say honestly that the evidence is not enough.
 *
 * Resolver V2 (deterministic):
 *   1. Group the candidate senses by lemma + part of speech.
 *   2. Score each group with part-of-speech cues from the neighbouring words.
 *   3. Score each sense with lexical evidence from the dictionary's own
 *      definition, examples, grammar frame and phrasal-verb label.
 *   4. Resolve only when the winner has enough sense-specific evidence AND
 *      clearly beats the other senses and groups. Otherwise return "uncertain"
 *      with the ranked candidates. Dictionary order never creates confidence.
 *
 * `resolveContextSenseOutcome` is the honest V2 result. `resolveContextSense`
 * is a backwards-compatible adapter for the Reading UI, which cannot show an
 * uncertain state yet: it returns the best-ranked guess instead.
 */

import type { DictionaryEntry } from "@/lib/dictionary/mw";
import { newIdCounters, placeMeanings } from "@/lib/dictionary/note-senses";
import { instantiationUndecidable } from "./unit-role";
import type { SenseSource } from "@/types/dictionary";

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
  /** Every dictionary example kept for this sense (contextual evidence). */
  examples?: string[];
  /** Dictionary grammar frame for the sense, e.g. "usually + to". */
  grammar?: string;
  /** Phrasal verb this sense belongs to, e.g. "point out". */
  phrase?: string;
  /** False when the sense's entry does not list the clicked form (a homograph, e.g. noun "limit" for "limited"). */
  formMatch?: boolean;
  /** True for a capitalised headword (e.g. "Greater" in "Greater London"). */
  proper?: boolean;
  /** Multi-word idioms the sense's entry lists, e.g. "rather than". */
  idioms?: string[];
  /** Set when the sense belongs to a defined run-on ("rather than"); the parent headword ("rather"). */
  runOnOf?: string;
  /** Set only for a sense from the fallback source (not MW). `id` is then that source's own sense id. */
  source?: SenseSource;
  /** Wordly-authored learner-facing gloss (fallback senses). Never replaces `definition`, the source text. */
  shortGloss?: string;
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
  const counters = newIdCounters();
  return entries.flatMap((entry) => {
    // A phrase's spaces become hyphens in its id ("rather than" -> "rather-than").
    const group = `${entry.word.toLowerCase().split(" ").join("-")}:${entry.partOfSpeech}`;
    // Regular senses keep their positional ids; note senses (defined only in a usage note) have their own, so no id moves.
    return placeMeanings(entry, group, group, counters).map(({ meaning, id }) => {
      const sense: ReadingSense = {
        id,
        lemma: entry.word.toLowerCase(),
        partOfSpeech: entry.partOfSpeech,
        definition: cleanSenseDefinition(meaning.definition),
      };
      if (meaning.definitionVi) sense.definitionVi = meaning.definitionVi;
      if (meaning.examples[0]) sense.example = meaning.examples[0];
      if (meaning.examples.length > 0) sense.examples = meaning.examples;
      if (meaning.grammar) sense.grammar = meaning.grammar;
      if (meaning.phrase) sense.phrase = meaning.phrase;
      if (entry.formMatch === false) sense.formMatch = false;
      if (/^[A-Z]/.test(entry.word)) sense.proper = true;
      if (entry.definedRunOn) sense.runOnOf = entry.definedRunOn.parent;
      if (meaning.source) sense.source = meaning.source;
      if (meaning.shortGloss) sense.shortGloss = meaning.shortGloss;
      if (entry.idioms) sense.idioms = entry.idioms;
      return sense;
    });
  });
}

// --- Part of speech from the words around the click -------------------------

const DETERMINERS = new Set("a an the this these those such some many any its their his her our my your more most few several other another no each every both".split(" "));
const MODALS = new Set("can could may might must shall should will would".split(" "));
const BE_HAVE = new Set("is are was were be been being am has have had".split(" "));
const PREPOSITIONS = new Set("of in on at by for with from into onto about over under between among through during against toward towards".split(" "));
const LINKING = new Set("is are was were be been being has have had do does did".split(" "));
const SUBJECT_PRONOUNS = new Set("i you he she it we they who".split(" "));
/**
 * Words that open an object noun phrase: "measure THE temperature", "charge YOUR phone".
 * Demonstratives are left out: "an important issue THAT ..." is a relative clause, not an object.
 */
const OBJECT_DETERMINERS = new Set("the a an her his its their my your our some any another".split(" "));
const ADVERBS_BEFORE_VERB = new Set("not never also simply always often usually already therefore".split(" "));
/** Suffixes that make a preceding word an adjective: "emotional SUPPORT", "affordable ALTERNATIVES". */
const ADJECTIVE_SUFFIX = /(?:able|ible|ful|ous|ive|ional|ical|less)$/;

type PosScores = Record<string, number>;

/**
 * Part-of-speech evidence from the neighbouring words. Each cue is a general
 * English pattern (not tied to any word); scores are additive and in the same
 * "units of evidence" as the lexical scores below.
 */
function inferPartOfSpeech(surface: string, before: string[], after: string[]): PosScores {
  const scores: PosScores = {};
  const add = (pos: string, amount: number) => { scores[pos] = (scores[pos] ?? 0) + amount; };
  const prev = before[before.length - 1]?.toLowerCase();
  const prev2 = before[before.length - 2]?.toLowerCase();
  const next = after[0]?.toLowerCase();
  const lower = surface.toLowerCase();

  if (prev && DETERMINERS.has(prev)) { add("noun", 3); add("adjective", 1); }
  // Comparative/superlative adjective between a determiner and a following noun:
  // "a greater challenge", "the largest city". This offsets the generic
  // determiner→noun cue without making -er agent nouns adjectives everywhere.
  if (prev && DETERMINERS.has(prev) && next && /(?:er|est)$/.test(lower)) add("adjective", 3);
  // Participial adjective inside a noun phrase: "with limited green space",
  // "the adopted solution". A following token is required so sentence-final
  // past-tense verbs are not pulled toward adjective.
  if (next && /(?:ed|en)$/.test(lower) && prev && (DETERMINERS.has(prev) || PREPOSITIONS.has(prev))) add("adjective", 3);
  // The same for -ing participles before a content word: "the surrounding countryside",
  // "under increasing pressure". Before a function word ("the building was") it stays open.
  if (next && /ing$/.test(lower) && prev && (DETERMINERS.has(prev) || PREPOSITIONS.has(prev)) && isContentWord(next)) add("adjective", 3);
  if (prev === "to" || (prev && MODALS.has(prev))) add("verb", 3);
  if (prev && PREPOSITIONS.has(prev)) { add("noun", 2); add("adjective", 0.5); }
  if (prev && BE_HAVE.has(prev)) {
    if (/(?:ed|en|n)$/.test(lower)) { add("verb", 2); add("adjective", 1); } else add("adjective", 1);
  }
  // "introduced measures": the previous word is a past-tense verb, so this is its object.
  // Not when the -ed word opens a noun phrase ("with limited green space"): it is then a
  // participial adjective, and the clicked word may be another modifier, not an object.
  if (prev && /ed$/.test(prev) && !BE_HAVE.has(prev2 ?? "") && !DETERMINERS.has(prev) && !(prev2 && (DETERMINERS.has(prev2) || PREPOSITIONS.has(prev2)))) add("noun", 2);
  // "such charges may affect": a noun subject is followed by a modal or auxiliary.
  if (next && (MODALS.has(next) || LINKING.has(next))) add("noun", 2);
  // "cycling and walking.": a coordinated -ing form closing the sentence reads as a noun.
  if (/ing$/.test(lower) && (next === undefined || prev === "and" || prev === "or")) add("noun", 1.5);
  if (/ing$/.test(lower)) add("verb", 0.5);
  if (lower.endsWith("ly") && lower.length > 4) add("adverb", 3);

  // V2 cues.
  // A subject pronoun is followed by a verb: "she LEFT", "he POINTED".
  if (prev && SUBJECT_PRONOUNS.has(prev)) add("verb", 3);
  if (next && OBJECT_DETERMINERS.has(next)) {
    // Imperative: a sentence-initial word followed by an object phrase ("CHARGE your phone").
    if (before.length === 0) add("verb", 3);
    // A verb taking an object: "scientists MEASURE the temperature".
    else if (prev && !DETERMINERS.has(prev) && !PREPOSITIONS.has(prev) && !ADJECTIVE_SUFFIX.test(prev)) add("verb", 2);
  }
  // An adjective-looking word before: "emotional SUPPORT".
  if (prev && ADJECTIVE_SUFFIX.test(prev)) add("noun", 2);
  // "the transport OF goods", "in charge OF": a noun heads an "of" phrase.
  if (next === "of") add("noun", 2);
  // An adverb before: "also CONTRIBUTES", "simply EXPANDING".
  if (prev && (ADVERBS_BEFORE_VERB.has(prev) || (prev.endsWith("ly") && prev.length > 4))) add("verb", 1.5);
  // Past tense / participle ending without an auxiliary: "contributed money".
  if (/ed$/.test(lower) && prev && !BE_HAVE.has(prev) && !DETERMINERS.has(prev)) add("verb", 1.5);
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

// --- Lexical evidence ----------------------------------------------------------

const STOPWORDS = new Set("a an the and or but of to in on at by for with from as is are was were be been it its this that these those they their them he she his her him we our you your not no than then so such also may can will would could should have has had do does did which who whom whose what when where how into onto about over more most one something someone people used make makes thing things way part get got let say too any all out off per yet nor own via why"
  .split(" "));

const STEM_LENGTH = 6;
/**
 * Crude stem: drop one common inflection and a final "e", keep the first letters.
 * "times"/"time" and "increases"/"increased" agree; "journey" and "journal" stay apart.
 */
function stemOf(word: string): string {
  const lower = word.toLowerCase();
  const base = lower.length > 4 ? lower.replace(/(?:ing|ed|s)$/, "") : lower;
  return base.replace(/e$/, "").slice(0, STEM_LENGTH);
}
const tokensOf = (text: string) => text.toLowerCase().match(/[a-z]+/g) ?? [];

/** Words that can carry meaning: not function words, and at least three letters ("job", "bus"). */
function isContentWord(word: string): boolean {
  return word.length > 2 && !STOPWORDS.has(word) && !DETERMINERS.has(word) && !PREPOSITIONS.has(word) && !MODALS.has(word) && !SUBJECT_PRONOUNS.has(word);
}

function contentStems(text: string): Set<string> {
  return new Set(tokensOf(text).filter(isContentWord).map(stemOf));
}

/**
 * Evidence thresholds, in "units of evidence" (about one shared content word
 * each). They are conservative by construction rather than fitted:
 * - minEvidence 2: one shared word is common coincidence between a sentence and
 *   a definition; two independent signals (two words, or one word plus an exact
 *   neighbouring-word collocation) are not.
 * - minSenseMargin 2: the winner must be ahead of the next sense of the same
 *   lemma and part of speech by two units. Evidence that several senses share
 *   (a grammar frame such as "usually + to", a common particle) cancels out,
 *   so only discriminating evidence can decide.
 * - minGroupMargin 2: about one strong syntactic cue; below that, the part of
 *   speech or lemma is genuinely ambiguous.
 */
export interface ResolverThresholds {
  minEvidence: number;
  minSenseMargin: number;
  minGroupMargin: number;
}
export const DEFAULT_THRESHOLDS: ResolverThresholds = { minEvidence: 2, minSenseMargin: 2, minGroupMargin: 2 };
/** Ordering-only boost for a controlled-passage hint. Kept below minEvidence on purpose. */
const HINT_ORDER_BOOST = 1.5;

/**
 * Local context is far more diagnostic than the rest of the sentence: a word
 * within NEAR_WINDOW positions of the clicked word counts fully, a farther one
 * only FAR_WEIGHT as much. (Distant words coincide with example sentences by chance.)
 */
const NEAR_WINDOW = 3;
const FAR_WEIGHT = 0.5;

interface EvidenceContext {
  /** Content-word stems of the sentence, each with its distance (in words) from the clicked word. */
  contextStems: Map<string, number>;
  targetStems: Set<string>;
  prev?: string;
  next?: string;
  after: string[];
  /** Comparative adjective before a noun, e.g. "a greater challenge". */
  comparativeAdjective?: boolean;
}

/**
 * Adjacent-word evidence: a content word beside the clicked word that also sits
 * beside the headword in one of the sense's examples ("emotional support").
 * Function words never count: every sense of a verb shares "to", "with", "she".
 */
function collocationEvidence(sense: ReadingSense, ctx: EvidenceContext): { score: number; stems: Set<string> } {
  let best = { score: 0, stems: new Set<string>() };
  for (const example of sense.examples ?? []) {
    const words = tokensOf(example);
    words.forEach((word, i) => {
      if (!ctx.targetStems.has(stemOf(word))) return;
      let score = 0;
      const stems = new Set<string>();
      if (ctx.next && isContentWord(ctx.next) && words[i + 1] !== undefined && stemOf(words[i + 1]) === stemOf(ctx.next)) { score += 1.5; stems.add(stemOf(ctx.next)); }
      if (ctx.prev && isContentWord(ctx.prev) && words[i - 1] !== undefined && stemOf(words[i - 1]) === stemOf(ctx.prev)) { score += 1.5; stems.add(stemOf(ctx.prev)); }
      if (score > best.score) best = { score, stems };
    });
  }
  return best;
}

/** The dictionary's own grammar frame, e.g. "usually + to", agreeing with the next word. */
function grammarEvidence(sense: ReadingSense, next?: string): number {
  if (!sense.grammar || !next) return 0;
  const grammar = sense.grammar.toLowerCase();
  return grammar.includes(`+ ${next}`) || grammar.includes(` or ${next}`) || grammar.includes(`by ${next}`) ? 1 : 0;
}

type PhraseMatch = "match" | "mismatch" | "none";

/** A phrasal-verb sense ("point out") only applies when its particle follows the clicked word. */
function phraseMatch(sense: ReadingSense, after: string[]): PhraseMatch {
  if (!sense.phrase) return "none";
  const particles = sense.phrase.toLowerCase().split(/\s+/).slice(1);
  const matches = particles.length > 0 && particles.every((particle, i) => after[i]?.toLowerCase() === particle);
  return matches ? "match" : "mismatch";
}

/**
 * Whether the particle following the word counts as EVIDENCE for a phrase-labelled sense. Adjacency is not instantiation
 * when the phrase ends in a preposition: the same words are also ordinary verb + prepositional phrase, and Wordly cannot
 * tell them apart (see `instantiationUndecidable`). Such a sense stays a candidate; it is neither rewarded for the
 * adjacency nor does it penalise the word's plain senses, so it can never become `Meaning here` on adjacency alone.
 */
function particleCountsAsEvidence(sense: ReadingSense, after: string[]): boolean {
  return phraseMatch(sense, after) === "match" && !instantiationUndecidable({ surface: sense.phrase ?? "" });
}

/** Weight of a context word shared with an example sentence, and with the definition. */
const EXAMPLE_WORD_WEIGHT = 1;
const DEFINITION_WORD_WEIGHT = 0.5;

/**
 * Sense-specific lexical evidence: shared words, collocation, grammar frame,
 * phrasal particle. Examples are written as usage, so a shared word there
 * predicts the context well; definitions use abstract defining vocabulary
 * ("other", "left", "someone") that unrelated sentences share, so they weigh less.
 */
function morphologyMeaningEvidence(sense: ReadingSense, ctx: EvidenceContext): number {
  if (!ctx.comparativeAdjective || sense.partOfSpeech !== "adjective") return 0;
  // Comparative forms such as "greater" express degree/extent. Prefer adjective senses
  // whose own definition describes size, amount, importance, intensity or degree over
  // lexicalized senses such as "Greater London". This is morphology-level evidence,
  // not a word-specific override.
  const definition = sense.definition.toLowerCase();
  return /\b(?:large|larger|great|greater|important|serious|strong|high|amount|degree|extent|intense|considerable)\b/.test(definition) ? 2 : 0;
}

function senseEvidence(sense: ReadingSense, ctx: EvidenceContext): number {
  const definitionStems = contentStems(sense.definition);
  const exampleStems = contentStems((sense.examples ?? []).join(" "));
  // A word that earns collocation credit does not also count as a shared word:
  // one word is one signal, not two.
  const collocation = collocationEvidence(sense, ctx);
  let score = collocation.score;
  for (const [stem, distance] of ctx.contextStems) {
    if (collocation.stems.has(stem)) continue;
    const locality = distance <= NEAR_WINDOW ? 1 : FAR_WEIGHT;
    if (exampleStems.has(stem)) score += EXAMPLE_WORD_WEIGHT * locality;
    else if (definitionStems.has(stem)) score += DEFINITION_WORD_WEIGHT * locality;
  }
  score += grammarEvidence(sense, ctx.next);
  score += morphologyMeaningEvidence(sense, ctx);
  if (particleCountsAsEvidence(sense, ctx.after)) score += 2.5;
  return score;
}

// --- Resolution ----------------------------------------------------------------

export type UncertainReason = "lemma-or-pos-ambiguous" | "weak-sense-evidence" | "part-of-idiom";

export type ContextSenseOutcome =
  | {
      status: "resolved";
      primary: ReadingSense;
      /** Other senses of the same form; secondary UI only. */
      alternatives: ReadingSense[];
      /** Sense-specific evidence behind the choice (not a probability). */
      evidence: number;
    }
  | {
      status: "uncertain";
      reason: UncertainReason;
      /**
       * Plausible senses, best first. The order is evidence, then the
       * controlled-passage prior, then dictionary position; it is a ranking
       * for a learner to choose from, not an automatic choice.
       */
      candidates: ReadingSense[];
      /** True when the lemma and part of speech were clear and only the sense is open. */
      lemmaResolved: boolean;
      /** The listed idiom the clicked word sits in ("rather than"), when that is why it is uncertain. */
      idiom?: string;
    };

interface Scored {
  sense: ReadingSense;
  group: string;
  pos: number;
  evidence: number;
  score: number;
  prior: number;
  index: number;
}

/**
 * The senses that are real candidates for the clicked token: senses of entries
 * that list the clicked form, and not capitalised proper headwords when the
 * token is lowercase mid-sentence. Falls back to every sense rather than
 * returning none. Sense ids are always computed over ALL entries first, so
 * filtering never changes an id.
 */
function candidateSenses(entries: DictionaryEntry[], words: string[], index: number): ReadingSense[] {
  return candidatePartition(entries, words, index).kept;
}

/**
 * The candidates, and the senses that were filtered out ONLY because the dictionary's inflection list does not name the
 * clicked form (`formMatch === false`). That list is morphology, not grammar: MW lists "funding" only under the VERB "fund",
 * so the noun senses of "fund" are filtered out even in a sentence that plainly uses the noun. They are kept apart so the
 * resolver can take a filtered sense back when strong grammatical evidence contradicts the survivors.
 */
function candidatePartition(entries: DictionaryEntry[], words: string[], index: number): { all: ReadingSense[]; kept: ReadingSense[]; droppedByForm: ReadingSense[] } {
  const all = flattenSenses(entries);
  const tokenIsLowercase = index > 0 && /^[a-z]/.test(words[index] ?? "");
  const kept = all.filter((sense) => sense.formMatch !== false && !(sense.proper && tokenIsLowercase));
  if (kept.length === 0) return { all, kept: all, droppedByForm: [] };
  const droppedByForm = all.filter((sense) => sense.formMatch === false && !(sense.proper && tokenIsLowercase));
  return { all, kept, droppedByForm };
}

/** An idiom listed in the entry that contains the clicked word, as it appears in the sentence. */
function idiomContaining(sense: ReadingSense, words: string[], index: number): string | null {
  if (index < 0) return null;
  const lower = words.map((word) => word.toLowerCase());
  for (const idiom of sense.idioms ?? []) {
    const parts = idiom.split(" ");
    for (let start = Math.max(0, index - parts.length + 1); start <= index && start + parts.length <= lower.length; start++) {
      if (parts.every((part, k) => lower[start + k] === part || stemOf(lower[start + k]) === stemOf(part))) return idiom;
    }
  }
  return null;
}

function otherSensesInDisplayOrder(primary: ReadingSense, senses: ReadingSense[]): ReadingSense[] {
  const others = senses.filter((sense) => sense.id !== primary.id);
  // Same part of speech first: they are the most plausible "other" readings.
  return [
    ...others.filter((sense) => sense.partOfSpeech === primary.partOfSpeech),
    ...others.filter((sense) => sense.partOfSpeech !== primary.partOfSpeech),
  ];
}

/**
 * Resolve the clicked word to one exact sense, or report uncertainty. Returns
 * null only when there are no candidate senses at all. Chooses only among the
 * dictionary's own senses; never invents or merges one.
 */
export function resolveContextSenseOutcome(
  { surface, sentence, wordIndex, entries }: ContextSenseInput,
  thresholds: Partial<ResolverThresholds> = {}
): ContextSenseOutcome | null {
  const { minEvidence, minSenseMargin, minGroupMargin } = { ...DEFAULT_THRESHOLDS, ...thresholds };
  const words = sentenceWords(sentence);
  const surfaceLower = surface.toLowerCase();
  const index = words[wordIndex]?.toLowerCase() === surfaceLower ? wordIndex : words.findIndex((w) => w.toLowerCase() === surfaceLower);
  const { all: allSenses, kept, droppedByForm } = candidatePartition(entries, words, index);
  if (kept.length === 0) return null;
  const before = index >= 0 ? words.slice(0, index) : [];
  const after = index >= 0 ? words.slice(index + 1) : [];

  const posScores = inferPartOfSpeech(surface, before, after);
  // Grammatical evidence may VETO what form filtering left, never prove a sense. When a part of speech that filtering removed has
  // at least the evidence the resolver itself needs to choose a group (minGroupMargin) and beats every surviving part of speech, the
  // survivors are contradicted by the context: the filtered senses of that part of speech are candidates again, so a lone surviving
  // sense can no longer resolve merely because the grammatically plausible senses were filtered away.
  const survivorBest = Math.max(0, ...kept.map((sense) => posScores[sense.partOfSpeech] ?? 0));
  const restored = droppedByForm.filter((sense) => (posScores[sense.partOfSpeech] ?? 0) >= minGroupMargin && (posScores[sense.partOfSpeech] ?? 0) > survivorBest);
  const senses = restored.length > 0 ? allSenses.filter((sense) => kept.includes(sense) || restored.includes(sense)) : kept;
  const topPos = Math.max(0, ...senses.map((sense) => posScores[sense.partOfSpeech] ?? 0));

  // The clicked word and the headword are excluded, so a sense is not rewarded for repeating them.
  const targetStems = new Set([stemOf(surface), ...senses.map((sense) => stemOf(sense.lemma))]);
  const contextStems = new Map<string, number>();
  words.forEach((word, i) => {
    if (i === index || !isContentWord(word.toLowerCase())) return;
    const stem = stemOf(word);
    if (targetStems.has(stem)) return;
    const distance = index >= 0 ? Math.abs(i - index) : Infinity;
    contextStems.set(stem, Math.min(contextStems.get(stem) ?? Infinity, distance));
  });
  const ctx: EvidenceContext = {
    contextStems,
    targetStems,
    prev: before[before.length - 1]?.toLowerCase(),
    next: after[0]?.toLowerCase(),
    after,
    comparativeAdjective: Boolean(after[0] && /(?:er|est)$/.test(surfaceLower) && before[before.length - 1] && DETERMINERS.has(before[before.length - 1].toLowerCase())),
  };

  // Controlled-passage hints are only a tie-break prior: they can order candidates
  // but never create confidence, because they carry no evidence from this sentence.
  const isHinted = (sense: ReadingSense) =>
    SENSE_HINTS.some((hint) =>
      sense.lemma === hint.lemma &&
      sense.partOfSpeech === hint.partOfSpeech &&
      (hint.senseId ? sense.id === hint.senseId : sense.definition.toLowerCase().includes(hint.definitionIncludes)) &&
      (hint.nextWord === undefined || after[0]?.toLowerCase() === hint.nextWord) &&
      (posScores[hint.partOfSpeech] ?? 0) >= topPos
    );

  const phraseMatched = new Set(senses.filter((sense) => particleCountsAsEvidence(sense, after)).map((sense) => sense.lemma));
  const scored: Scored[] = senses.map((sense, i) => {
    const pos = posScores[sense.partOfSpeech] ?? 0;
    const evidence = senseEvidence(sense, ctx);
    // A phrasal-verb sense whose particle is absent does not apply; a plain sense
    // is less likely when a phrasal sense of the same verb does apply.
    let penalty = 0;
    if (phraseMatch(sense, after) === "mismatch") penalty = 5;
    else if (!sense.phrase && phraseMatched.has(sense.lemma)) penalty = 2;
    return {
      sense,
      group: `${sense.lemma}|${sense.partOfSpeech}`,
      pos,
      evidence,
      score: pos + evidence - penalty,
      prior: isHinted(sense) ? 1 : 0,
      index: i,
    };
  });
  // Dictionary position is the LAST tie-break; it never contributes to confidence.
  const ranked = [...scored].sort((a, b) => b.score - a.score || b.prior - a.prior || a.index - b.index);
  // For display only: a hint outranks a single coincidental word but never real evidence
  // (HINT_ORDER_BOOST < minEvidence). The resolve/uncertain decision below ignores it.
  const orderScore = (r: Scored) => r.score + r.prior * HINT_ORDER_BOOST;
  const display = [...scored].sort((a, b) => orderScore(b) - orderScore(a) || a.index - b.index);

  const top = ranked[0];
  const sameGroup = ranked.filter((r) => r.group === top.group && r !== top);
  const otherGroups = ranked.filter((r) => r.group !== top.group);
  const groupLead = otherGroups.length === 0 ? Infinity : top.score - Math.max(...otherGroups.map((r) => r.score));
  const bestRivalEvidence = Math.max(0, ...sameGroup.map((r) => r.evidence));

  let reason: UncertainReason | null = null;
  // Best candidate is not a context-resolved sense. A one-sense group that beat OTHER groups of the same lookup won
  // only through the part-of-speech cues (hand-built, and wrong often enough to matter): they may rank and filter
  // candidates, but they carry no evidence about the sense, so such a sense needs positive sense evidence like any
  // other. A SOLE candidate (nothing else was ever a candidate: one-sense entry, or only one entry lists the form)
  // is a different case: nothing was outranked.
  const wonOnPosAlone = sameGroup.length === 0 && otherGroups.length > 0 && top.evidence < minEvidence;
  if (groupLead < minGroupMargin) reason = "lemma-or-pos-ambiguous";
  else if (wonOnPosAlone) reason = "weak-sense-evidence";
  else if (sameGroup.length > 0 && !(top.evidence >= minEvidence && top.evidence - bestRivalEvidence >= minSenseMargin)) {
    reason = "weak-sense-evidence";
  }

  // A listed idiom ("rather than", "not necessarily") means the standalone senses may not apply. The learner is told
  // whenever the click sits in one, however many senses the word has; only a sense that was about to be resolved is
  // demoted to "part-of-idiom" (an already uncertain result keeps its own reason).
  const idiom = idiomContaining(top.sense, words, index);
  if (idiom && reason === null) reason = "part-of-idiom";

  if (reason === null) {
    return { status: "resolved", primary: top.sense, alternatives: otherSensesInDisplayOrder(top.sense, senses), evidence: top.evidence };
  }

  // Plausible groups: those whose best score is within the group margin of the winner's.
  const groupBest = new Map<string, number>();
  for (const r of ranked) if (!groupBest.has(r.group)) groupBest.set(r.group, r.score);
  // When a part-of-speech win was demoted for lack of sense evidence, the groups it outranked stay candidates: the
  // cues that outranked them are not evidence, so uncertainty must not also discard the sense the learner may need.
  const plausible = wonOnPosAlone ? display : display.filter((r) => top.score - (groupBest.get(r.group) ?? -Infinity) < minGroupMargin);
  return {
    status: "uncertain",
    reason,
    candidates: plausible.map((r) => r.sense),
    lemmaResolved: reason !== "lemma-or-pos-ambiguous",
    ...(idiom ? { idiom } : {}),
  };
}

/**
 * Backwards-compatible adapter for the Reading UI, which has no uncertain state
 * yet: an uncertain outcome returns its best-ranked candidate as the primary
 * sense, exactly as before. Phase B should consume `resolveContextSenseOutcome`.
 */
export const resolveContextSense: ContextSenseResolver = (input) => {
  const outcome = resolveContextSenseOutcome(input);
  if (outcome === null) return null;
  if (outcome.status === "resolved") return { primary: outcome.primary, alternatives: outcome.alternatives };
  const primary = outcome.candidates[0];
  const words = sentenceWords(input.sentence);
  const surfaceLower = input.surface.toLowerCase();
  const index = words[input.wordIndex]?.toLowerCase() === surfaceLower ? input.wordIndex : words.findIndex((w) => w.toLowerCase() === surfaceLower);
  return { primary, alternatives: otherSensesInDisplayOrder(primary, candidateSenses(input.entries, words, index)) };
};
