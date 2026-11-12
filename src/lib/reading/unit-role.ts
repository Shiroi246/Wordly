import type { LexicalUnit, RoleBasis, UnitRole } from "./lexical-unit";

/**
 * Decide whether a verified lexical unit should REPLACE the clicked word or be OFFERED next to it.
 *
 * The product rule: a click is the learner's question about that word. A larger unit may take over only
 * when the clicked word cannot accurately represent its meaning or function in this occurrence. A unit
 * existing, being saveable, being common, being a compound, or coming from a given source is NOT enough.
 *
 * The decision is asymmetric on purpose: it is made for (unit, clicked constituent), so `air
 * conditioning` can be primary for `conditioning` and secondary for `air`.
 *
 * Order of evidence (first match wins):
 *   1. weak evidence (mentioned only)            -> secondary. No definition exists to save.
 *   2. phrasal verb (MW structure)               -> PRIMARY. The particle changes the lexical meaning.
 *   3. productive frame                          -> secondary. Function word(s) + one content word
 *      ("for example", "not negatively", "as a result") is a regular syntactic pattern, not lexical dependence.
 *   4. no definitions to compare                 -> secondary (cannot establish inadequacy: stay conservative).
 *   5. VETOES: any evidence the clicked word explains itself -> secondary:
 *        a. the unit's definition is built from the clicked word ("a system for cooling the AIR");
 *        b. the definition's head term is one the word's own senses name ("a ROOF that ..." / "an AREA ...");
 *        c. the word's own senses share its defining vocabulary (two or more content stems).
 *      d. SOURCE EVIDENCE OF LITERAL USE: the unit's own words occur, in that order, in an example sentence of
 *         the clicked word's own (non-idiom) senses. The dictionary itself shows the word used in this frame
 *         without the idiom, so the word can represent itself here.
 *   6. otherwise -> PRIMARY (nothing in the word's own senses accounts for the unit).
 *
 * A separate boundary (`withinCapability`, applied at discovery) demotes anything these rules would promote that Wordly
 * cannot tell apart from ordinary compositional syntax: it is offered, not claimed.
 *
 * Only 2 (explicit MW metadata) and 6 can promote. 6 is promotion by ABSENCE of any adequacy evidence, so it
 * is the part to distrust. Its failure modes, stated plainly:
 *   - a unit whose definition is worded with different vocabulary from the word's own senses is treated as
 *     "not accounted for" even if the word is adequate on its own (a FALSE PROMOTION);
 *   - the head-term extraction expects "a <noun> that/of/used ...", and finds nothing for "Used to say ...";
 *   - the stemmer is crude, so related words can fail to match (false promotion) or unrelated ones match
 *     (false non-promotion).
 * False promotion changes what the learner asked about; false non-promotion costs one click. The vetoes are
 * therefore deliberately broad, and an undecidable case is never promoted. The semantic-target benchmark
 * (npm run bench:target) is the authority, not this function.
 */
export interface RoleInput {
  unit: Pick<LexicalUnit, "tier" | "surface"> & { canonical?: string };
  /** The clicked word as written plus the dictionary lemma(s) it normalises to, lowercase. */
  clickedWords: readonly string[];
  phrasalVerb: boolean;
  /** MW lists the surface as a spelling variant of a SINGLE-word headword: the words are one word, not independent. */
  spellingVariant?: boolean;
  /** The unit's definitions, as its own source words them. */
  unitGlosses: readonly string[];
  /** The clicked word's OWN senses (phrases excluded), as the dictionary words them. */
  ownGlosses: readonly string[];
  /** Example sentences of the clicked word's OWN senses (entry senses; idioms and run-ons excluded). */
  ownExamples?: readonly string[];
}

/** Closed-class words that make a leading "frame": prepositions, articles/determiners, negators, "as". */
const FRAME_WORDS = new Set(
  ("a an the this that these those some any each every no not never of in on at by for with from to into onto about over under between among through during against upon within without as").split(" ")
);

/** Function and filler words that carry no meaning of their own for matching definitions. */
const STOP = new Set(
  ("a an the and or but of to in on at by for with from as is are was were be been it its this that these those not no than then so such also may can will would could should have has had do does did which who whom whose what when where how into onto about over more most one something someone people used make makes thing things way part get got let say too any all out off per yet nor own via why").split(" ")
);

/** Crude stem, enough to equate inflections ("roofs"/"roof", "drying"/"dry"). Its misses are listed above. */
export function stemOf(word: string): string {
  const lower = word.toLowerCase();
  const base = lower.length > 4 ? lower.replace(/(?:ing|ed|es|s)$/, "") : lower;
  return base.replace(/e$/, "").slice(0, 6);
}

const contentWords = (text: string): string[] => (text.toLowerCase().match(/[a-z]+/g) ?? []).filter((word) => word.length > 2 && !STOP.has(word));
const stemsOf = (text: string): Set<string> => new Set(contentWords(text).map(stemOf));

/**
 * The meaning part of a dictionary gloss. MW appends usage and grammar notes after an em dash
 * ("... —often used before another noun", "... —abbr. AC"); those are about the entry, not its meaning,
 * so they must never count as shared vocabulary. A gloss that starts with a dash is entirely a definition
 * ("—used to introduce ...").
 */
export function meaningOf(gloss: string): string {
  const text = gloss.trim();
  return (text.startsWith("—") ? text.slice(1) : text).split("—")[0].trim();
}

/** The head term a definition names: the last content word of its first clause ("A roof of ..." -> roof). */
export function glossHead(gloss: string): string | null {
  const text = gloss.toLowerCase().replace(/\([^)]*\)/g, " ").trim();
  if (/^(used|—|-)/.test(text)) return null; // "Used to say ..." names no genus
  const clause = text.split(/[,:;—]| that | which | used | of | for | in | with | who | by /)[0];
  const words = contentWords(clause);
  return words.length > 0 ? stemOf(words[words.length - 1]) : null;
}

const wordsIn = (text: string): string[] => text.toLowerCase().match(/[a-z]+/g) ?? [];

/** The unit's words appear contiguously, in order, in one of the clicked word's own example sentences. */
function literalUseAttested(input: RoleInput): boolean {
  const forms = [input.unit.canonical, input.unit.surface].filter((form): form is string => Boolean(form)).map(wordsIn).filter((words) => words.length >= 2);
  if (forms.length === 0) return false;
  return (input.ownExamples ?? []).some((example) => {
    const tokens = wordsIn(example);
    return forms.some((form) => tokens.some((_, at) => form.every((word, k) => tokens[at + k] === word)));
  });
}

/**
 * The prepositions the audit (2026-11-12) covered: in, on, to, for, by, of, from, plus their close relatives. Adverbial
 * particles (out, up, down, off, away, back, over, through, around, along, across) are deliberately NOT here: the audit
 * found no evidence that units ending in them are ambiguous, and `point out` / `build up` are verified positives.
 */
const PREPOSITIONS = new Set(
  "in on at by for with from to into onto about upon of within without against between among".split(" ")
);

/**
 * RUNTIME CAPABILITY BOUNDARY, not a claim about the unit. MW proves a unit exists; it does not prove THIS sentence
 * instantiates it, and for a unit ending in a preposition the same words in the same order are also ordinary verb (or
 * noun) + prepositional phrase ("traffic grew on the roads", "they live in the suburbs"). MW carries no syntactic
 * frame for its units and its own examples are too sparse to match a sentence's frame (audit 2026-11-12), so with the
 * evidence Wordly has it cannot distinguish the two readings. It therefore never claims such a candidate as the
 * primary target: the clicked word stays primary and the unit is offered ("Also here"). Legitimate units in this class
 * (`lead to`, `look for`, `depend on`) are demoted exactly like false matches; they remain discoverable and reachable.
 * Other classes are left to the final audit rather than guessed.
 */
export function instantiationUndecidable(unit: Pick<LexicalUnit, "surface"> & { canonical?: string }): boolean {
  const last = (text: string | undefined) => (text ?? "").toLowerCase().split(" ").filter(Boolean).pop() ?? "";
  return PREPOSITIONS.has(last(unit.canonical)) || PREPOSITIONS.has(last(unit.surface));
}

/**
 * The ONE place the boundary is applied: where discovery assigns a role to a candidate. Anything the rules would
 * promote that Wordly cannot tell apart from ordinary syntax is demoted to an offer; everything already secondary keeps
 * its own basis. A spelling variant is orthographic identity (one word written with a space), not an ambiguous word
 * sequence, so it is exempt. `decideUnitRole` itself is unchanged: it is the evidence rules, this is the boundary.
 */
export function withinCapability(unit: Pick<LexicalUnit, "surface"> & { canonical?: string }, decision: { role: UnitRole; basis: RoleBasis }): { role: UnitRole; basis: RoleBasis } {
  if (decision.role === "primary" && decision.basis !== "spelling-variant" && instantiationUndecidable(unit)) {
    return { role: "secondary", basis: "instantiation-undecidable" };
  }
  return decision;
}

export function decideUnitRole(input: RoleInput): { role: UnitRole; basis: RoleBasis } {
  const primary = (basis: RoleBasis) => ({ role: "primary" as const, basis });
  const secondary = (basis: RoleBasis) => ({ role: "secondary" as const, basis });

  if (input.unit.tier !== "defined") return secondary("weak-evidence");
  // MW itself says these words are ONE word written with a space ("per cent" = "percent"). The clicked piece is not an
  // independent word with its own meaning here, so its standalone senses cannot represent the occurrence.
  if (input.spellingVariant) return primary("spelling-variant");
  if (input.phrasalVerb) return primary("phrasal-verb");

  const words = input.unit.surface.toLowerCase().split(" ").filter(Boolean);
  let leading = 0;
  while (leading < words.length && FRAME_WORDS.has(words[leading])) leading++;
  if (leading >= 1 && words.length - leading === 1) return secondary("productive-frame");

  if (input.unitGlosses.length === 0 || input.ownGlosses.length === 0) return secondary("no-definition");

  const unitMeanings = input.unitGlosses.map(meaningOf);
  const unitStems = stemsOf(unitMeanings.join(" "));
  const ownStems = stemsOf(input.ownGlosses.map(meaningOf).join(" "));
  const clickedStems = new Set(input.clickedWords.flatMap((word) => contentWords(word).map(stemOf)));

  if ([...clickedStems].some((stem) => unitStems.has(stem))) return secondary("word-in-definition");
  const heads = unitMeanings.map(glossHead).filter((head): head is string => head !== null);
  if (heads.some((head) => ownStems.has(head))) return secondary("head-retained");
  if ([...unitStems].filter((stem) => ownStems.has(stem)).length >= 2) return secondary("shared-meaning");
  if (literalUseAttested(input)) return secondary("literal-use-attested");

  return primary("no-standalone-support");
}
