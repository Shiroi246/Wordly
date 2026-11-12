/**
 * Lexical-unit discovery for Reading. Merriam-Webster first; a bounded Wiktionary fallback only for
 * words MW has no defined unit for. Server-side only.
 *
 *   click (a word in a sentence)
 *     -> MW evidence for the clicked word and its nearby content words
 *     -> units that span the click, matched against the sentence with MW's own inflection data
 *
 * The click only marks interest; it does not decide the unit boundary. A unit is returned only when
 * MW itself supplies the expression (see `UnitEvidence`) or, only when MW has none around the click,
 * the fallback source lists it as an entry or form. Adjacency alone never creates one.
 *
 * Cost is bounded: the clicked word plus at most four neighbours (two each side), skipping closed-class
 * words that cannot head a unit. MW responses are cached by Next for a day, and a click already needs
 * the clicked word's response.
 */

import { sentenceWords } from "@/lib/reading/context-sense";
import { matchLexicalUnits, type LexicalUnit, type UnitPhrase } from "@/lib/reading/lexical-unit";
import { decideUnitRole, withinCapability } from "@/lib/reading/unit-role";
import { WIKTIONARY_FALLBACK, type FallbackSource } from "./fallback-wiktionary";
import { lookupUnitEvidence, type UnitEvidence } from "./mw";

/** How far from the click a unit's other words are looked up. A unit of up to three words fits. */
const NEIGHBOUR_REACH = 2;

/**
 * Words never looked up as neighbours: articles, prepositions, particles, conjunctions, pronouns,
 * auxiliaries, negation. A unit is found through its content word, so a click on one of these still
 * finds the unit from the neighbouring head ("point OUT", "rather THAN", "NOT necessarily").
 * They keep their own form for matching.
 */
const NOT_LOOKED_UP = new Set(
  ("a an the this that these those of in on at by for with from to into onto about over under between among through during against toward towards " +
    "up down out off away back around along across and or but nor so yet if as than then not no is are was were be been being am do does did have has had " +
    "it its he she they we you i his her their our your my me him them us who whom whose which what when where how there here very too also only just even")
    .split(" ")
);

export async function discoverLexicalUnits(sentence: string, wordIndex: number, deps: DiscoveryDeps = {}): Promise<LexicalUnit[]> {
  const words = sentenceWords(sentence).map((word) => word.toLowerCase());
  if (!Number.isInteger(wordIndex) || !words[wordIndex]) return [];

  const indexes: number[] = [];
  for (let i = Math.max(0, wordIndex - NEIGHBOUR_REACH); i <= Math.min(words.length - 1, wordIndex + NEIGHBOUR_REACH); i++) {
    if (i === wordIndex || !NOT_LOOKED_UP.has(words[i])) indexes.push(i);
  }

  const evidence = new Map<number, UnitEvidence>();
  await Promise.all(
    indexes.map(async (i) => {
      try {
        evidence.set(i, await lookupUnitEvidence(words[i]));
      } catch {
        // A neighbour that cannot be fetched only means less evidence; the clicked word is checked below.
      }
    })
  );
  if (!evidence.has(wordIndex)) return [];

  const phrases: UnitPhrase[] = [];
  for (const item of evidence.values()) {
    for (const phrase of item.defined) phrases.push({ phrase, tier: "defined" });
    for (const phrase of item.mentioned) phrases.push({ phrase, tier: "mentioned" });
    // MW's own spelling variants of a defined entry ("per cent" under "percent"): defined, with the headword as canonical.
    for (const [phrase, headword] of Object.entries(item.variants)) phrases.push({ phrase, tier: "defined", canonical: headword, spellingVariant: !headword.includes(" ") });
  }
  const lemmasAt = (i: number): ReadonlySet<string> => new Set(evidence.get(i)?.lemmas ?? []);
  const clicked = evidence.get(wordIndex)!;
  const clickedWords = [words[wordIndex], ...clicked.lemmas];
  // The role is decided for THIS click: the same unit can be primary for one constituent and secondary for another.
  // The evidence rules decide; then the capability boundary (a unit Wordly cannot tell from ordinary syntax is never claimed).
  const withRole = (unit: LexicalUnit, phrasalVerb: boolean, unitGlosses: readonly string[]): LexicalUnit => ({
    ...unit,
    ...withinCapability(unit, decideUnitRole({ unit, clickedWords, phrasalVerb, spellingVariant: unit.spellingVariant === true, unitGlosses, ownGlosses: clicked.ownGlosses, ownExamples: clicked.ownExamples })),
  });
  const mwUnits = matchLexicalUnits(words, wordIndex, lemmasAt, phrases).map((unit) => {
    const known = [...evidence.values()].find((item) => item.definitions[unit.canonical])?.definitions[unit.canonical];
    return withRole(unit, known?.phrasalVerb ?? false, known?.glosses ?? []);
  });

  // Merriam-Webster first, always. When MW defines a unit around the click the fallback is never
  // consulted; it is only for words MW has no saveable lexical unit for.
  if (mwUnits.some((unit) => unit.tier === "defined")) return mwUnits;
  const fallback = deps.fallback === undefined ? WIKTIONARY_FALLBACK : deps.fallback;
  if (!fallback) return mwUnits;
  const fallbackWithRole = fallbackUnits(words, wordIndex, fallback).map((unit) => withRole(unit, false, fallback.entries(unit.canonical).flatMap((entry) => entry.meanings.map((meaning) => meaning.definition))));
  return [...mwUnits, ...fallbackWithRole].sort((a, b) => b.span[1] - b.span[0] - (a.span[1] - a.span[0]) || a.span[0] - b.span[0]);
}

/**
 * Units for an EXPLICIT selection of words [start, end]. An exact-span dictionary match proves the lexical interpretation
 * exists; it does not prove this sentence instantiates it, and the learner's selection adds no confidence. The independent
 * evidence is the click-role judgement: does any constituent word's own click treat this very unit as primary (the word
 * cannot represent the occurrence on its own)? That is recorded as selectionSupported on the exact-span unit(s) only.
 */
export async function discoverSelectionUnits(sentence: string, start: number, end: number, deps: DiscoveryDeps = {}): Promise<LexicalUnit[]> {
  const atStart = await discoverLexicalUnits(sentence, start, deps);
  const exact = atStart.filter((unit) => unit.tier === "defined" && unit.span[0] === start && unit.span[1] === end);
  if (exact.length === 0) return atStart;
  const supported = new Set<string>();
  for (let k = start; k <= end; k++) {
    const units = k === start ? atStart : await discoverLexicalUnits(sentence, k, deps);
    for (const unit of units) if (unit.tier === "defined" && unit.role === "primary" && unit.span[0] === start && unit.span[1] === end) supported.add(unit.canonical);
  }
  return atStart.map((unit) => (exact.includes(unit) ? { ...unit, selectionSupported: supported.has(unit.canonical) } : unit));
}

export interface DiscoveryDeps {
  /** The fallback source. Defaults to the bounded Wiktionary subset; `null` turns the fallback off. */
  fallback?: FallbackSource | null;
}

/** Longest expression the fallback source is asked about. */
const MAX_FALLBACK_WORDS = 4;

/** `target` occurs in the sentence and covers [start, end] while being longer than it. */
function longerExpressionAround(words: readonly string[], target: readonly string[], start: number, end: number): boolean {
  if (target.length <= end - start + 1) return false;
  for (let at = Math.max(0, end - target.length + 1); at <= start && at + target.length <= words.length; at++) {
    if (target.every((word, k) => words[at + k] === word)) return true;
  }
  return false;
}

/**
 * Units from the fallback source around the click. Candidates are only stretches of the sentence the
 * source itself lists (an entry headword or one of its listed forms); nothing is generated from
 * adjacency, so with no matching source entry there is no unit.
 */
function fallbackUnits(words: readonly string[], wordIndex: number, fallback: FallbackSource): LexicalUnit[] {
  const found = new Map<string, LexicalUnit>();
  for (let length = 2; length <= MAX_FALLBACK_WORDS; length++) {
    for (let start = Math.max(0, wordIndex - length + 1); start <= wordIndex && start + length <= words.length; start++) {
      const end = start + length - 1;
      const surface = words.slice(start, end + 1).join(" ");
      for (const match of fallback.find(surface)) {
        // The source says this expression is an ellipsis/variant of a longer one, and the sentence has the
        // longer one: the longer expression is what the learner met, and it has no entry. Never shorten it.
        if (match.pointsTo.some((target) => longerExpressionAround(words, target.split(" "), start, end))) continue;
        // The source says the entry is idiomatic/figurative only and that its literal use is just the
        // separate words. Whether THIS sentence uses the idiom cannot be confirmed deterministically
        // (the entry has no examples, so contextual evidence for its sense never reaches the resolver's
        // threshold), so the unit is not offered. An entry existing is not a usable sense for this use.
        if (match.needsContext) continue;
        found.set(`${start},${end},${match.canonical}`, { surface, span: [start, end], canonical: match.canonical, source: "wiktionary", tier: "defined", role: "secondary", basis: "undecided" });
      }
    }
  }
  return [...found.values()];
}
