import type { LexicalSource, LexicalUnit } from "./lexical-unit";
import { lookupIntent } from "./lookup-intent";
import type { WordSpan } from "./sentence";

/**
 * Lexical-unit confidence is separate from sense confidence. This module is only about the first:
 * "which vocabulary unit is being used here?". Which SENSE of the unit applies is decided afterwards by
 * the contextual resolver, or by the learner when the resolver is not sure.
 *
 * A unit may become the primary lookup target only when it is VERIFIED and SAVEABLE (`tier: "defined"`:
 * MW's own entry/run-on, or the approved fallback source's entry or listed form), it spans the clicked
 * word, AND it was judged primary for this click: the clicked word cannot accurately represent the
 * occurrence on its own. Being verified is necessary, never sufficient. Discovery-only evidence
 * (`tier: "mentioned"`) never promotes, and adjacency never creates a unit.
 */
export function promotableUnit(units: readonly LexicalUnit[], wordIndex: number): LexicalUnit | undefined {
  // `units` are ordered widest first, so the most specific verified unit wins. `role` was decided for this
  // very click (see unit-role.ts): a verified unit that the clicked word can do without stays secondary.
  return units.find((unit) => unit.tier === "defined" && unit.role === "primary" && unit.span[0] <= wordIndex && wordIndex <= unit.span[1]);
}

/** The lookup target the Reading uses after promotion; structurally a `WordSelection`. */
export interface PromotedTarget {
  /** The words as written in the Reading ("taken place"), never replaced by the dictionary form. */
  surface: string;
  span: WordSpan;
  phraseId?: string;
  /** The dictionary form ("take place"), set only when it differs from the surface. */
  canonical?: string;
  /** Set only for the fallback source; absent means Merriam-Webster. */
  source?: Exclude<LexicalSource, "merriam-webster">;
  sentence: string;
  wordIndex: number;
  anchorId?: string;
}

/**
 * The unit as a lookup target. The learner's clicked selection is not modified: the caller keeps it, so
 * the standalone word remains available. No sense is chosen here.
 */
export function promotedTarget(click: { sentence: string; wordIndex: number; anchorId?: string }, unit: LexicalUnit): PromotedTarget | null {
  const intent = lookupIntent(click.sentence, unit.span[0], unit.span[1]);
  if (!intent) return null;
  return {
    ...intent,
    ...(unit.canonical !== intent.surface ? { canonical: unit.canonical } : {}),
    ...(unit.source === "wiktionary" ? { source: "wiktionary" as const } : {}),
    sentence: click.sentence,
    wordIndex: unit.span[0],
    ...(click.anchorId ? { anchorId: click.anchorId } : {}),
  };
}
