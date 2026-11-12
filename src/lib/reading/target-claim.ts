import type { ContextSenseOutcome } from "./context-sense";
import type { LexicalUnit } from "./lexical-unit";
import { instantiationUndecidable } from "./unit-role";

/**
 * Explicit selection establishes the REQUESTED SURFACE, not lexical-unit identity. A dictionary entry whose words exactly equal
 * the selection (a discovered unit, or just the selected text looked up as written) proves only that this lexical interpretation
 * EXISTS; it does not prove this sentence instantiates it, and the learner's act of selecting adds no confidence. A selection may
 * be claimed (a context-resolved sense) only when independent evidence supports the exact-span unit: the click-role judgement
 * (`selectionSupported`, see discoverSelectionUnits) treats it as primary for at least one of its words. A spelling variant is one
 * word written with a space, not a word sequence, so it is exempt. Anything else stays directly reachable as a chooser; the
 * learner's pick is learner-selected.
 */
export function selectionClaimable(unit: Pick<LexicalUnit, "spellingVariant" | "selectionSupported"> | undefined): boolean {
  return Boolean(unit && (unit.spellingVariant || unit.selectionSupported === true));
}

/**
 * What a lookup may CLAIM, given how its target came about.
 *
 * A sense claim (`Meaning here`) presupposes that the target is supported. A unit the learner deliberately OPENED from an
 * offer ("Also here") is a lookup of that unit's meanings, not evidence that this sentence uses it: opening it is the
 * learner's action, and a learner's action cannot raise Wordly's confidence. When the opened unit is one Wordly could not
 * tell apart from ordinary syntax (`instantiationUndecidable`), even a sole candidate or a resolver result is therefore
 * never presented as resolved: it stays a chooser the learner decides from, and their pick is learner-selected.
 * The same holds for an explicit selection with no independent unit support (`selectionClaimable`).
 *
 * TARGET CONFIDENCE DOES NOT CREATE SENSE CONFIDENCE. Even when an explicit selection's target is supported, a result with zero positive
 * contextual sense evidence (the unit has one dictionary sense, so "resolved" would only mean that sense exists) is not the exact
 * contextual sense: it stays a chooser (supported target + unresolved sense) and the learner's pick is learner-selected. This is for the
 * explicit-selection path only (`explicitSelection`); clicks, promoted units and authored Context Support are not affected.
 *
 * Everything else is returned unchanged. A spelling variant (one word written with a space) is not in the class.
 */
export function outcomeForTarget(
  target: { surface: string; canonical?: string; source?: string; phraseId?: string; span: readonly [number, number] },
  outcome: ContextSenseOutcome | null,
  options: { unclaimedSelection?: boolean; explicitSelection?: boolean } = {}
): ContextSenseOutcome | null {
  if (!outcome || outcome.status !== "resolved") return outcome;
  const isSpan = target.span[0] !== target.span[1];
  const openedUnit = isSpan && Boolean(target.canonical) && !target.source && !target.phraseId;
  const withheld = (openedUnit && instantiationUndecidable({ surface: target.surface, canonical: target.canonical })) || (isSpan && options.unclaimedSelection === true) || (isSpan && options.explicitSelection === true && outcome.evidence <= 0);
  if (!withheld) return outcome;
  return { status: "uncertain", reason: "weak-sense-evidence", candidates: [outcome.primary, ...outcome.alternatives], lemmaResolved: true };
}
