import { PRACTICE_GLOSSES } from "@/data/practice-glosses";
import { WIKTIONARY_SHORT_GLOSSES } from "@/data/lexical-sources/wiktionary-short-glosses";
import type { SenseOrigin, SavedWordItem, SenseSource } from "@/types/dictionary";
import type { ReadingSense } from "./context-sense";
import type { WordSpan } from "./sentence";
import { splitAtSpan } from "./sentence";
import { exampleForEncounter } from "./example-fit";

/**
 * One exact meaning the learner saved from this Reading, kept with the sentence
 * and the words they clicked. This is the unit Understand and Practice work on.
 */
/**
 * Where a lookup's meaning came from (`SenseOrigin`, defined with SavedWordItem, which persists it). Learner
 * interaction cannot raise Wordly's semantic confidence: a sense the learner picked from an unresolved candidate set
 * stays "learner-selected" and is never presented or kept as if the resolver had confirmed it. Curated words and
 * phrases (Reading's own authored content) carry no origin.
 */
export type { SenseOrigin };

/**
 * The provenance of a meaning, from a session meaning (`origin`) or a saved item (`senseOrigin`). An item with no
 * recorded origin is UNKNOWN: never silently "context-resolved". Nothing is fabricated for items saved before
 * provenance existed, and nothing about them is rewritten.
 */
export function senseOriginOf(item: { origin?: SenseOrigin; senseOrigin?: SenseOrigin }): SenseOrigin | "unknown" {
  return item.origin ?? item.senseOrigin ?? "unknown";
}

/**
 * True when the exact sense is the learner's own pick from candidates Wordly could not decide between. A task or
 * surface that would otherwise say "this is the meaning in this sentence" must not state that as fact for such a
 * sense: it asks about the meaning the learner SAVED. Exact-sense learning itself is unchanged.
 */
export function isLearnerSelected(item: { origin?: SenseOrigin; senseOrigin?: SenseOrigin }): boolean {
  // AI suggestions also need the conservative "meaning you saved" wording downstream.
  return senseOriginOf(item) === "learner-selected" || senseOriginOf(item) === "ai-selected";
}

export interface SessionMeaning {
  /** Stable dictionary sense id: mw:{lemma}:{pos}:{n}, or a prototype id for curated words and phrases. */
  id: string;
  word: string;
  partOfSpeech: string;
  /** Full dictionary definition; this is what My Words stores. */
  definition: string;
  definitionVi?: string;
  /** Reading sentence the meaning was met in, and the clicked word/phrase within it. */
  sentence: string;
  span: WordSpan;
  /** Optional usage pattern, e.g. "reluctant to + verb"; never required. */
  usage?: string;
  /** Set for a sense not from Merriam-Webster; kept with the definition for attribution. */
  source?: SenseSource;
  /** This word's other senses (with their own ids), used as fair wrong answers. */
  otherSenses: { id: string; definition: string; partOfSpeech: string; source?: SenseSource; shortGloss?: string }[];
  /** Wordly-authored short gloss of this exact sense, when the lookup carried one (highest gloss priority). */
  shortGloss?: string;
  /** How Wordly came to offer this sense (see `SenseOrigin`). Absent for curated content. */
  origin?: SenseOrigin;
  /**
   * This exact sense's own dictionary example, kept in memory for Practice feedback only. Present only when
   * `exampleForEncounter` accepted it for the encounter. Never the Reading sentence and never persisted: the saved
   * item's `example` stays the encountered sentence.
   */
  sourceExample?: string;
}

/** The part of a dictionary definition before any ": " gloss, for quick reading. */
export function shortDefinition(definition: string): string {
  const head = definition.split(": ")[0].trim();
  return head.length >= 12 ? head : definition;
}

export const GLOSS_MAX_LENGTH = 70;

/**
 * Short learner-facing meaning for Practice. Presentation only: the sense id and
 * the full definition are untouched. A curated gloss wins; otherwise the
 * dictionary definition is shortened only by dropping its ": " gloss and
 * "(such as …)" asides, and only if the result stays short and clear. If it
 * doesn't, the dictionary wording is used as is.
 */
export function learnerGloss(senseId: string, definition: string, sense: { shortGloss?: string; source?: unknown } = {}): string {
  return resolveLearnerGloss({ id: senseId, definition, ...sense }, practiceShortening).text;
}

function practiceShortening(definition: string): string {
  const trimmed = shortDefinition(definition)
    .replace(/\s*\(such as[^)]*\)/gi, "")
    .replace(/\((something or someone|someone or something|something|someone)\)/gi, "$1")
    .replace(/\s+/g, " ")
    .trim();
  if (trimmed.length === 0 || trimmed.length > GLOSS_MAX_LENGTH) return shortDefinition(definition);
  return /^[A-Z][a-z]/.test(trimmed) ? trimmed.charAt(0).toLowerCase() + trimmed.slice(1) : trimmed;
}

/**
 * THE shared policy for the learner-facing English wording of one exact sense (Reading and Practice both use it).
 * Semantic wording only: no examples, Vietnamese, attribution, provenance or task logic.
 *
 * 1. the sense's own explicit `shortGloss`;
 * 2. the curated `PRACTICE_GLOSSES` gloss for this exact sense id;
 * 3. the curated `WIKTIONARY_SHORT_GLOSSES` gloss for this exact sense id;
 * 4. source-safe fallback: a sense from an external source (`source` set, e.g. Wiktionary) keeps its source
 *    definition VERBATIM; an MW/internal definition goes through `mwFallback` (each surface's existing shortening).
 *
 * `text` is the curated wording as authored (lowercase); callers own display casing. `controlled` is true for 1-3.
 */
export function resolveLearnerGloss(
  sense: { id: string; definition: string; shortGloss?: string; source?: unknown },
  mwFallback: (definition: string) => string = shortDefinition,
): { text: string; controlled: boolean } {
  const curated = sense.shortGloss ?? PRACTICE_GLOSSES[sense.id]?.gloss ?? WIKTIONARY_SHORT_GLOSSES[sense.id];
  if (curated) return { text: curated, controlled: true };
  return { text: sense.source ? sense.definition : mwFallback(sense.definition), controlled: false };
}

/**
 * The learner gloss the Dictionary may lead with for one exact sense, or `null` when the source definition should stand
 * alone. It is the SAME shared resolution Reading and Practice use (`resolveLearnerGloss`: the sense's own `shortGloss`,
 * then the curated exact-sense gloss), and only a CONTROLLED (authored) gloss counts: the mechanical fallback that merely
 * trims a source definition is not a learner gloss, so a sense without one stays exactly as the source wrote it. A gloss
 * that restates the source definition (ignoring case, spacing and a final full stop) is not distinct and is dropped, so
 * the same text is never shown twice. The source definition itself is never changed here.
 */
export function dictionaryLearnerGloss(sense: { id: string; definition: string; shortGloss?: string; source?: unknown }): string | null {
  const gloss = resolveLearnerGloss(sense);
  if (!gloss.controlled) return null;
  const plain = (text: string) => text.toLowerCase().replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim();
  if (plain(gloss.text) === plain(sense.definition)) return null;
  return gloss.text.charAt(0).toUpperCase() + gloss.text.slice(1);
}

/**
 * The meaning Reading shows for an exact sense: the shortest accurate wording that is already controlled.
 * Presentation only; the sense id and the source definition are never changed.
 *
 * 1. a controlled short gloss for this EXACT sense (the sense's own `shortGloss`, or Practice's curated gloss);
 * 2. otherwise the dictionary definition as Reading has always shown it: MW trimmed at its first ": " gloss,
 *    and a source definition from another dictionary exactly as written (never trimmed or rewritten).
 *
 * `controlled` is true for 1: such a gloss is already clear, so no example is needed to explain it.
 */
export function readingGloss(sense: { id: string; definition: string; shortGloss?: string; source?: unknown }): { text: string; controlled: boolean } {
  const gloss = resolveLearnerGloss(sense);
  return gloss.controlled ? { text: gloss.text.charAt(0).toUpperCase() + gloss.text.slice(1), controlled: true } : gloss;
}

/**
 * A short sentence reinforcing the sense after an answer: the curated exact-sense example first (controlled learning
 * content), otherwise the exact sense's compatible source example carried by the session meaning. Never generated.
 */
export function reinforcingExample(senseId: string, sourceExample?: string): string | undefined {
  return PRACTICE_GLOSSES[senseId]?.example ?? sourceExample;
}

export function clickedForm(meaning: SessionMeaning): string {
  return splitAtSpan(meaning.sentence, meaning.span).hit;
}

/**
 * The exact learning target Save persists: the resolved sense (its id, canonical word, POS, source
 * definition and provenance) together with the encountered sentence and span. Understand and Practice in
 * the Reading consume this; nothing downstream re-interprets the clicked surface.
 */
export function sessionMeaningFor(target: { sentence: string; span: WordSpan }, sense: ReadingSense, alternatives: readonly ReadingSense[], usage?: string, origin?: SenseOrigin): SessionMeaning {
  // The same compatibility policy Reading display uses: the sense's own example, not the Reading sentence, and it must
  // contain the encountered form when that differs from the lemma.
  const sourceExample = exampleForEncounter(sense, splitAtSpan(target.sentence, target.span).hit, target.sentence);
  return {
    id: sense.id,
    word: sense.lemma,
    partOfSpeech: sense.partOfSpeech,
    definition: sense.definition,
    definitionVi: sense.definitionVi,
    sentence: target.sentence,
    span: target.span,
    usage,
    ...(sense.source ? { source: sense.source } : {}),
    ...(sense.shortGloss ? { shortGloss: sense.shortGloss } : {}),
    otherSenses: alternatives.map((other) => ({ id: other.id, definition: other.definition, partOfSpeech: other.partOfSpeech, ...(other.source ? { source: other.source } : {}), ...(other.shortGloss ? { shortGloss: other.shortGloss } : {}) })),
    ...(origin ? { origin } : {}),
    ...(sourceExample ? { sourceExample } : {}),
  };
}

/** The My Words / main Practice item for a session meaning: `word` is the canonical form, `sourceWord` the encountered one. */
export function savedItemFor(meaning: SessionMeaning, dateAdded: string): SavedWordItem {
  return {
    id: meaning.id,
    word: meaning.word,
    partOfSpeech: meaning.partOfSpeech,
    definition: meaning.definition,
    ...(meaning.definitionVi ? { definitionVi: meaning.definitionVi } : {}),
    example: meaning.sentence,
    dateAdded,
    sourceWord: clickedForm(meaning),
    // Provenance is recorded only when known; its absence means unknown, never context-resolved.
    ...(meaning.origin ? { senseOrigin: meaning.origin } : {}),
    ...(meaning.source ? { source: meaning.source } : {}),
  };
}
