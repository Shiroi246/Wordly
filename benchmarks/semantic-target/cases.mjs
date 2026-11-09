// Semantic Target Contract: the regression matrix.
//
// This file encodes the PRODUCT CONTRACT, not the current implementation. A row says what the learning
// target SHOULD be when a learner clicks `click` in the sentence containing `needle`. The runner
// (scripts/semantic-target-benchmark.mjs) measures what the app does today against it and reports every
// difference; nothing here is edited to make the current code pass.
//
// THE CONTRACT (rules 1-8)
//  1. A click is the learner's intent: default = explain THAT word in context.
//  2. Context selects the meaning; normalisation (lemma) is a search aid, never the learning target.
//  3. A larger lexical unit may become primary ONLY when the standalone clicked word cannot accurately
//     represent the encountered use (e.g. `taken place`: standalone take/place do not mean "happen").
//  4. A compositional compound does not override the click (`roofs` in `green roofs` is still `roof`).
//  5. A collocation is context evidence, never a saveable multi-word target.
//  6. If both readings are legitimate, the clicked word stays primary and the larger unit is OFFERED.
//  7. Promotion is NOT: a verified phrase exists / a dictionary multi-word headword exists / the words are
//     adjacent / the phrase is common. The test is: "can the clicked word be accurately explained on its
//     own for this occurrence?" Yes -> keep the click primary. No -> the larger unit may be primary.
//  8. A promoted unit always keeps a secondary route back to the single word.
//
// Row fields
//   categories   A standalone polysemy | B inflection | C strong lexicalised unit | D compositional compound |
//                E contextual collocation | F function-word constituent | G ambiguous intent |
//                H source fallback | I unsupported
//   certainty    "clear": the expectation follows directly from the rules.
//                "ambiguous": reasonable judgement differs; the expectation is Rule 6's default (click
//                primary, unit offered). Violations on these rows are reported as SOFT.
//   synthetic    always false here: every category occurs in the three real passages.
//   expected.scope        "standalone" | "unit" (what the learning target should be)
//   expected.canonical    the dictionary form of that target
//   expected.source       "merriam-webster" | "wiktionary" (source of the exact sense)
//   expected.senseIds     acceptable exact sense ids, or null = "no stable expectation recorded" (missing
//                         evidence, stated explicitly rather than guessed)
//   expected.promote      the larger unit should become the primary target
//   expected.offerLarger  true | false | "optional": the larger unit is offered as a secondary option
//   expected.offer        what the offered unit is (canonical, source, its exact sense ids / short gloss
//                         IF the learner then chooses it)
//   expected.escape       a secondary route to the single word must exist (only when promoted)
//   expected.gloss        expected learner English gloss where existing controlled data supports one
//   expected.encounteredSurface   the words the saved target must keep as encountered
//   VI: no Vietnamese is authored here. Every row's VI expectation is "must be the support for the SAME exact
//   sense as the target"; the runner audits whether the app's data path can supply that (it cannot observe
//   AI-enriched text offline, so it reports the path, not the text).

const MW = "merriam-webster";
const WIKT = "wiktionary";

/** One expression, several constituent clicks. `per` overrides the shared expectation for a given click. */
function expression(id, categories, needle, shared, why, clicks) {
  return Object.entries(clicks).map(([click, per]) => ({
    id: `${id}/${click}`,
    expression: id,
    categories,
    needle,
    click,
    synthetic: false,
    why: per.why ?? why,
    certainty: per.certainty ?? shared.certainty ?? "clear",
    expected: { escape: null, offer: null, gloss: null, ...shared.expected, ...per.expected },
  }));
}

const standalone = (canonical, senseIds, extra = {}) => ({ scope: "standalone", canonical, source: MW, senseIds, promote: false, offerLarger: false, ...extra });

export const CASES = [
  // ---- A. normal standalone polysemy ----------------------------------------------------------------------------
  ...expression("limited", ["A"], "limited green space", {}, "`limited` is an ordinary adjective here; the following noun phrase does not change what the word means.", {
    limited: { expected: { ...standalone("limited", ["mw:limited:adjective:1"]), encounteredSurface: "limited" } },
  }),
  ...expression("surrounding", ["A"], "surrounding countryside", {}, "Adjective use of a participle form; its own dictionary entry has the exact sense.", {
    surrounding: { expected: { ...standalone("surrounding", ["mw:surrounding:adjective:1"]), encounteredSurface: "surrounding" } },
  }),

  // ---- B. inflection / morphology ---------------------------------------------------------------------------------
  ...expression("greater", ["B"], "a greater challenge", {}, "Normalisation through `great` is only how the entry is found. The learner is asking about the encountered comparative; the surface `greater` is kept. The degree/extent sense is the contextual one.", {
    greater: { expected: { ...standalone("great", ["mw:great:adjective:2"]), encounteredSurface: "greater" } },
  }),
  // The comparative is an inflection of `far`, and MW lists the idiom `far from` (= certainly not) under `far`. The sentence is the
  // literal, physical use ("more distant from work"): `farther` has its own distance senses, so the idiom must not replace the click.
  ...expression("farther from", ["B", "C"], "move farther from work", {}, "Comparative of `far`, used literally for physical distance. MW's own examples for `far` already use `far from` literally (`wandered far from home`), so the click can represent itself; the idiom `far from` = 'certainly not' must not take over.", {
    farther: { expected: { ...standalone("farther", ["mw:farther:adverb:1"]), offerLarger: "optional", encounteredSurface: "farther" },
      why: "The click stays `farther`. Whether `far from` may still be OFFERED is left optional: the source evidence cannot tell this literal use from a genuine idiomatic use of the same words, so offering keeps the real expression reachable (Rule 6); it must never be primary." },
  }),
  ...expression("neighbourhoods", ["B"], "In neighbourhoods", {}, "British spelling + plural normalise to `neighborhood`; the encountered form is kept.", {
    neighbourhoods: { expected: { ...standalone("neighborhood", ["mw:neighborhood:noun:1"]), encounteredSurface: "neighbourhoods" } },
  }),

  // ---- C/F. strong lexicalised units: the standalone word cannot represent the use ---------------------------------------------
  ...expression("taken place", ["C", "F"], "has taken place", { expected: { scope: "unit", canonical: "take place", source: MW, senseIds: ["mw:take-place:phrase:1"], promote: true, offerLarger: null, escape: true, gloss: "To happen", encounteredSurface: "taken place" } },
    "Standalone `take` (carry, remove, ...) and `place` (location) do not mean 'happen'. Neither constituent can represent the use, so the unit is the target from either click.", {
    taken: {}, place: { why: "Function-like noun inside a light-verb idiom: standalone `place` (location) is wrong for this use." },
  }),
  ...expression("point out", ["C", "F"], "point out that", { expected: { scope: "unit", canonical: "point out", source: MW, senseIds: ["mw:point:verb:9"], promote: true, offerLarger: null, escape: true, encounteredSurface: "point out" } },
    "A phrasal verb: the particle changes the meaning ('mention'). Standalone `point` (indicate with a finger) and `out` (away from inside) do not represent it.", {
    point: { why: "Standalone `point` has a related but different sense (direct attention by pointing); the use here is 'mention'." }, out: { why: "The particle alone has no accurate standalone reading here." },
  }),
  ...expression("rather than", ["C", "F"], "rather than a replacement", { expected: { scope: "unit", canonical: "rather than", source: MW, senseIds: ["mw:rather-than:phrase:1"], promote: true, offerLarger: null, escape: true, encounteredSurface: "rather than" } },
    "'instead of': standalone `rather` ('to some degree') and `than` (comparison) do not carry that meaning.", {
    rather: {}, than: { why: "Function word; its standalone reading (comparison) is not the use here." },
  }),
  ...expression("air conditioning", ["C", "D"], "air conditioning and place", {}, "`conditioning` alone does not mean this (it means training or physical fitness), but `air` is literally air here.", {
    conditioning: { expected: { scope: "unit", canonical: "air conditioning", source: MW, senseIds: ["mw:air-conditioning:noun:1"], promote: true, offerLarger: null, escape: true, encounteredSurface: "air conditioning" }, why: "Standalone senses of `conditioning`/`condition` (train, soften hair, fitness) cannot represent the use: the unit is the target." },
    air: { expected: { ...standalone("air", ["mw:air:noun:1"]), offerLarger: true, offer: { canonical: "air conditioning", source: MW, senseIds: ["mw:air-conditioning:noun:1"] }, encounteredSurface: "air" }, why: "`air` is used in its ordinary literal sense here, so it can be explained on its own; the compound is offered secondarily (Rule 6)." },
  }),

  // ---- D/G/H. compositional compounds and ambiguous intent ------------------------------------------------------------------------
  ...expression("green roofs", ["D", "G", "H"], "Green roofs may", {}, "A compositional compound: a roof that is green/planted. `roof` keeps a valid standalone meaning, so the click stays primary and `green roof` is offered (Rule 4/6).", {
    roofs: { expected: { ...standalone("roof", ["mw:roof:noun:1"]), offerLarger: true, offer: { canonical: "green roof", source: WIKT, senseIds: null }, encounteredSurface: "roofs" } },
    green: { certainty: "ambiguous", expected: { ...standalone("green", ["mw:green:adjective:2"]), offerLarger: true, offer: { canonical: "green roof", source: WIKT, senseIds: null }, encounteredSurface: "green" },
      why: "`green` as 'covered with plants' (adjective:2) can be explained on its own, but the dictionary offers a colour sense first and the resolver cannot choose: genuinely ambiguous, so Rule 6's default applies." },
  }),
  ...expression("green space", ["D", "G", "H"], "limited green space", {}, "A conventional compound, but still modifier + head: `space` (an area) is accurate on its own.", {
    space: { expected: { ...standalone("space", ["mw:space:noun:1", "mw:space:noun:2"]), offerLarger: true, offer: { canonical: "greenspace", source: WIKT, senseIds: ["wikt:greenspace:noun:97d57be0"], gloss: "Open land in a city, such as a park, that is not built on" }, encounteredSurface: "space" } },
    green: { certainty: "ambiguous", expected: { ...standalone("green", ["mw:green:adjective:2"]), offerLarger: true, offer: { canonical: "greenspace", source: WIKT, senseIds: ["wikt:greenspace:noun:97d57be0"], gloss: "Open land in a city, such as a park, that is not built on" }, encounteredSurface: "green" },
      why: "In `green space`, `green` is not the colour (a learner clicking it most likely means the unit), yet a standalone sense ('covered by plants') exists. Genuinely ambiguous: Rule 6 default, with the unit offered prominently." },
  }),
  ...expression("public transport", ["D"], "improve public transport", {}, "Modifier + head, both used literally; MW has only a variant stem (`public transit`), i.e. weak evidence. The unit is allowed as an optional secondary offer.", {
    public: { expected: { ...standalone("public", ["mw:public:adjective:1", "mw:public:adjective:2"]), offerLarger: "optional", encounteredSurface: "public" } },
    transport: { expected: { ...standalone("transport", ["mw:transport:noun:1", "mw:transport:noun:4"]), offerLarger: "optional", encounteredSurface: "transport" } },
  }),
  ...expression("air pollution", ["D"], "air pollution", {}, "Ordinary composition: nothing in any source makes it a unit; both words are used literally.", {
    air: { expected: { ...standalone("air", ["mw:air:noun:1"]), encounteredSurface: "air" }, why: "Ordinary noun use (the sentence is `... contributes to air pollution`)." },
    pollution: { expected: { ...standalone("pollution", ["mw:pollution:noun:1", "mw:pollution:noun:2"]), encounteredSurface: "pollution" } },
  }),
  ...expression("artificial intelligence", ["D", "G"], "artificial intelligence", { certainty: "ambiguous" }, "A term of art, but `artificial` and `intelligence` (ability to learn/understand) are both accurate standalone. A learner may want either: Rule 6.", {
    artificial: { expected: { ...standalone("artificial", ["mw:artificial:adjective:1"]), offerLarger: true, offer: { canonical: "artificial intelligence", source: MW, senseIds: null }, encounteredSurface: "artificial" } },
    intelligence: { expected: { ...standalone("intelligence", ["mw:intelligence:noun:1"]), offerLarger: true, offer: { canonical: "artificial intelligence", source: MW, senseIds: null }, encounteredSurface: "intelligence" } },
  }),
  ...expression("for example", ["D", "G", "F"], "For example, a chatbot", { certainty: "ambiguous" }, "A fixed discourse expression, but compositional (for + example); `example` explains itself. Rule 6.", {
    example: { expected: { ...standalone("example", ["mw:example:noun:2"]), offerLarger: true, offer: { canonical: "for example", source: MW, senseIds: ["mw:for-example:phrase:1"] }, encounteredSurface: "example" } },
  }),
  ...expression("not necessarily", ["D", "G", "F"], "does not necessarily", { certainty: "ambiguous" }, "Negation + adverb: compositional, though MW lists the run-on. Genuinely ambiguous; Rule 6.", {
    necessarily: { expected: { ...standalone("necessarily", ["mw:necessarily:adverb:1"]), offerLarger: true, offer: { canonical: "not necessarily", source: MW, senseIds: ["mw:not-necessarily:phrase:1"] }, encounteredSurface: "necessarily" } },
    not: { why: "Standalone `not` has no usable MW sense (its entries are cross-references); the unit is the only informative target, but the click on a function word is still ambiguous intent.", expected: { ...standalone("not", null), offerLarger: true, offer: { canonical: "not necessarily", source: MW, senseIds: ["mw:not-necessarily:phrase:1"] }, encounteredSurface: "not" } },
  }),
  ...expression("quality of life", ["D", "G"], "reduces the quality of life", {}, "Weak MW evidence only (stems/example phrase, no sense). Both words are used literally; the unit may be offered but is never primary.", {
    quality: { expected: { ...standalone("quality", ["mw:quality:noun:1"]), offerLarger: "optional", encounteredSurface: "quality" } },
    life: { expected: { ...standalone("life", null), offerLarger: "optional", encounteredSurface: "life" }, why: "Which `life` sense applies is not recorded here (missing evidence); target scope is the point." },
  }),
  ...expression("as a result", ["D", "F"], "As a result", {}, "Discourse connective with weak MW evidence (stems only, no sense); `result` is explained by its ordinary noun sense.", {
    result: { expected: { ...standalone("result", ["mw:result:noun:1"]), offerLarger: "optional", encounteredSurface: "result" } },
  }),

  // ---- E. contextual collocations ----------------------------------------------------------------------------------------------------
  ...expression("health risks", ["E"], "increase health risks", {}, "A collocation: `health` helps pick the sense of `risks`; it is not a lexical target.", {
    health: { expected: { ...standalone("health", ["mw:health:noun:1", "mw:health:noun:2", "mw:health:adjective:2"]), encounteredSurface: "health" } },
    risks: { expected: { ...standalone("risk", ["mw:risk:noun:1"]), encounteredSurface: "risks" } },
  }),
  ...expression("mental effort", ["E"], "mental effort", {}, "A collocation.", {
    mental: { expected: { ...standalone("mental", ["mw:mental:adjective:1"]), encounteredSurface: "mental" } },
    effort: { expected: { ...standalone("effort", ["mw:effort:noun:1", "mw:effort:noun:2"]), encounteredSurface: "effort" } },
  }),
  ...expression("travel habits", ["E"], "travel habits", {}, "A collocation (and a curated Reading unit, which is not evidence of a lexical unit).", {
    travel: { expected: { ...standalone("travel", ["mw:travel:noun:1"]), encounteredSurface: "travel" } },
    habits: { expected: { ...standalone("habit", ["mw:habit:noun:1"]), encounteredSurface: "habits" } },
  }),

  // ---- I. unsupported: no source has a usable unit; nothing may be invented -------------------------------------------------------------
  ...expression("urban heat island", ["I"], "urban heat island", {}, "No source has the unit (Wiktionary's `heat island` is an ellipsis of it). The click is explained as the single word; nothing is shortened or invented.", {
    urban: { expected: { ...standalone("urban", ["mw:urban:adjective:1"]), encounteredSurface: "urban" } },
    heat: { expected: { ...standalone("heat", ["mw:heat:noun:1", "mw:heat:noun:2"]), encounteredSurface: "heat" } },
    island: { certainty: "ambiguous", expected: { ...standalone("island", ["mw:island:noun:2"]), encounteredSurface: "island" }, why: "Used figuratively ('an area separated from its surroundings'); the figurative sense exists standalone. Unit unsupported." },
  }),
  ...expression("move around", ["I"], "move around cities", {}, "Wiktionary's only definition is the moving-house sense (not this use); nothing is offered or invented.", {
    move: { expected: { ...standalone("move", ["mw:move:verb:2", "mw:move:verb:4"]), encounteredSurface: "move" } },
    around: { expected: { ...standalone("around", null), encounteredSurface: "around" }, why: "Which `around` sense applies is not recorded (missing evidence); scope is the point." },
  }),
];
