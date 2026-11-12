/**
 * Lexical units in Reading. Three things are kept apart and never collapsed into one string:
 *
 *   1. ENCOUNTERED SURFACE   what the Reading actually contains, e.g. "taken place".
 *                            `LexicalUnit.surface` + `span`; later `WordSelection.surface`, and the
 *                            saved meaning's `sentence` + `span`.
 *   2. CANONICAL LEXICAL UNIT the dictionary form of the unit carrying the meaning, e.g. "take place".
 *                            `LexicalUnit.canonical`; later `WordSelection.canonical` (the lookup query).
 *   3. EXACT SENSE            the real dictionary sense of that unit in this context, e.g.
 *                            `mw:take-place:phrase:1`. `ReadingSense.id`; this is what is saved.
 *
 * Normalisation (inflection) is only a way to FIND the canonical unit. The lemma of a word is not
 * automatically the learning unit, and nothing here pretends the Reading contained the canonical form.
 *
 * Pure and client-safe: no network. Discovery (which fetches the evidence) is in
 * `@/lib/dictionary/lexical-units`.
 */

import type { WordSpan } from "./sentence";

/**
 * How much the dictionary says about the unit.
 * - defined:   MW has a real entry or defined run-on with its own senses. May go on to exact-sense
 *              resolution and `Add this meaning`.
 * - mentioned: MW only mentions the expression (stems, example phrases) and gives it no sense of its
 *              own. Discovery evidence only: it can never become a saveable meaning by itself.
 * Expressions with no MW evidence are not units at all.
 */
export type UnitTier = "defined" | "mentioned";

export interface LexicalUnit {
  /** The words as written in the Reading, lowercased ("taken place"). */
  surface: string;
  /** Inclusive word-index range of the surface within the sentence. */
  span: WordSpan;
  /** Dictionary form of the unit ("take place"). Equal to `surface` when no normalisation was needed. */
  canonical: string;
  /** Which dictionary supplied the evidence. Never merged: a unit has exactly one source. */
  source: LexicalSource;
  tier: UnitTier;
  /**
   * For THE CLICK this unit was found from: should it replace the clicked word ("primary") or be offered
   * next to it ("secondary")? The same unit can be primary for one constituent and secondary for another.
   * Decided by `decideUnitRole` (see unit-role.ts); `basis` says why.
   */
  role: UnitRole;
  basis: RoleBasis;
  /** Set when the surface is MW's spelling variant of a single-word headword (see RoleBasis "spelling-variant"). */
  spellingVariant?: boolean;
  /**
   * Set only on a unit whose span EXACTLY equals an explicit selection (see discoverSelectionUnits): whether independent
   * evidence supports this sentence instantiating the unit, i.e. the unit is judged primary for a click on at least one of its
   * words. Absent or false = the dictionary proves only that the lexical interpretation EXISTS.
   */
  selectionSupported?: boolean;
}

export type UnitRole = "primary" | "secondary";

/** Why a unit is primary or secondary for a click. Stable codes, shown by the benchmark and tests. */
export type RoleBasis =
  | "undecided" // not yet decided (matching only)
  | "phrasal-verb" // MW marks the run-on a phrasal verb: the particle changes the lexical meaning
  | "no-standalone-support" // nothing in the clicked word's own senses accounts for the unit
  | "weak-evidence" // discovery-only (mentioned) evidence: never primary
  | "productive-frame" // function word(s) + one content word ("for example", "not necessarily"): compositional
  | "word-in-definition" // the unit's definition is built from the clicked word
  | "head-retained" // the unit is a kind of what the clicked word's own sense names ("a green roof is a roof")
  | "shared-meaning" // the clicked word's own senses share the unit's defining vocabulary
  | "literal-use-attested" // the dictionary's own examples for the clicked word already use it in this frame, literally
  | "no-definition" // nothing to compare: conservative
  | "instantiation-undecidable" // a candidate Wordly cannot tell apart from ordinary syntax with its source evidence: offered, never claimed (see unit-role.ts)
  | "spelling-variant"; // MW lists these words as a spelling variant of ONE headword ("per cent" = "percent"): not independent words

/** Merriam-Webster is primary; Wiktionary is only a fallback when MW has no defined unit for the words. */
export type LexicalSource = "merriam-webster" | "wiktionary";

export interface UnitPhrase {
  /** The multi-word form to look for in the sentence, lowercase words separated by single spaces. */
  phrase: string;
  tier: UnitTier;
  /** The dictionary headword this form is a spelling variant of, when it is not the headword itself. */
  canonical?: string;
  /** MW lists the form as a spelling variant of a SINGLE-word headword: one word written as several. */
  spellingVariant?: boolean;
}

const MAX_UNIT_WORDS = 6;

/**
 * Units that contain the word at `wordIndex`, from phrases the dictionary itself supplied.
 *
 * A phrase matches a stretch of the sentence when every phrase word is the sentence word or one of
 * its dictionary lemmas (`lemmasAt`): "taken place" matches "take place" because MW lists "taken" as
 * a form of "take". Nothing is generated from adjacency: with no supplied phrase there is no unit.
 */
export function matchLexicalUnits(
  words: readonly string[],
  wordIndex: number,
  lemmasAt: (index: number) => ReadonlySet<string>,
  phrases: readonly UnitPhrase[]
): LexicalUnit[] {
  if (!words[wordIndex]) return [];
  const found = new Map<string, LexicalUnit>();

  for (const { phrase, tier, canonical, spellingVariant } of phrases) {
    const parts = phrase.split(" ").filter(Boolean);
    if (parts.length < 2 || parts.length > MAX_UNIT_WORDS) continue;
    const firstStart = Math.max(0, wordIndex - parts.length + 1);
    for (let start = firstStart; start <= wordIndex && start + parts.length <= words.length; start++) {
      const matches = parts.every((part, k) => words[start + k] === part || lemmasAt(start + k).has(part));
      if (!matches) continue;
      const end = start + parts.length - 1;
      const key = `${start},${end},${parts.join(" ")}`;
      const existing = found.get(key);
      // The same expression can be both defined and merely mentioned: defined wins.
      if (existing && (existing.tier === "defined" || tier === "mentioned")) continue;
      found.set(key, { surface: words.slice(start, end + 1).join(" "), span: [start, end], canonical: canonical ?? parts.join(" "), source: "merriam-webster", tier, role: "secondary", basis: "undecided", ...(spellingVariant ? { spellingVariant: true } : {}) });
    }
  }
  // Wider units are the more specific lexical item; defined before mentioned at equal width.
  return [...found.values()].sort((a, b) => b.span[1] - b.span[0] - (a.span[1] - a.span[0]) || Number(b.tier === "defined") - Number(a.tier === "defined") || a.span[0] - b.span[0]);
}
