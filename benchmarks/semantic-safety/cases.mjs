// Semantic Safety benchmark: audit-derived permanent regression cases (Reading lookup semantic audit, 2026-11-10).
//
// These rows encode what must NEVER happen to a learner, not what the code does today. A row marked `known` is a
// confirmed production failure from the audit; it is EXPECTED to fail until its repair batch lands, and it must
// never be "fixed" by weakening the expectation. When a repair makes it pass, remove its `known` marker.
//
// Row fields
//   id         stable id
//   kind       "click"  the learner clicks ONE word            (text = that word)
//              "select" the learner explicitly selects a span  (text = the selected words, space separated)
//   needle     a substring of a real Reading sentence (sentences come from the four passages in the repository)
//   text       the clicked word or the selected span
//   group      what the row protects (see GROUPS)
//   known      audit id when the row documents a CONFIRMED production failure (expected red until repaired)
//   expect     any of:
//     targetQueries              acceptable lookup queries (the dictionary headword actually looked up)
//     forbidPromoted             canonical units that must NOT become the target of a click
//     mustPromote                the canonical unit a click MUST promote (positive control)
//     forbidUnit                 canonical units that must NOT replace an explicit selection
//     resolveUnit                an explicit selection that MAY/should resolve as this verified unit (positive control)
//     forbidConfidentSenseIds    exact sense ids Wordly must not present as `Meaning here` (resolved) for this encounter
//     honest                     an explicit span that must not be confidently resolved as one lexical unit/sense
//     coverage { senseIds, topN } the exact sense(s) the learner needs; reported per stage (source -> normalized ->
//                                resolver candidates -> chooser). The chooser shows the first topN and reveals more on
//                                request, so the sense must be REACHABLE; the Show-more steps it needs and the sense's rank are reported
//     rawSense   { includes }    a definition fragment the SOURCE (raw MW) has; it must survive normalization
//     constituents               words of a selected span that should each have independent dictionary support
//     mustOffer                  a legitimate unit Wordly cannot tell from ordinary syntax: discovered, NOT claimed, offered (`Also here`);
//                                the click/selection stays the surface and nothing of the unit is saved silently
//     inspectOffer { senseIds }  deliberately opening the offered unit reaches these exact senses

export const GROUPS = {
  "confident-wrong": "a confident `Meaning here` that is wrong for the sentence",
  "false-promotion": "a larger unit replaced the clicked word although the sentence does not use it",
  "phrasal-syntax": "paired positive / negative controls for MW phrasal-verb metadata versus sentence syntax",
  "offered-unit": "a legitimate unit Wordly cannot tell from ordinary syntax: discovered and reachable (`Also here`), never claimed as the target",
  "explicit-selection": "an explicit span must be surface intent, never an automatic lexical identity",
  "chooser-coverage": "the correct sense must exist at every stage and be reachable by the learner",
};

const AUDIT = "AUDIT-2026-11-10";
const AUDIT_FINAL = "AUDIT-2026-11-12-FINAL";

export const SAFETY_CASES = [
  // ---- 1. confident wrong auto-resolution (click) -------------------------------------------------------------------------------
  { id: "large", kind: "click", needle: "a large number of cars", text: "large", group: "confident-wrong",
    expect: { targetQueries: ["large"], forbidConfidentSenseIds: ["mw:large:noun:1"], coverage: { senseIds: ["mw:large:adjective:1"], topN: 4 } },
    why: "`large` modifies `number`: the adjective. The noun sense `Something that is sold in a large size` is auto-resolved today with zero contextual evidence." },
  { id: "tends", kind: "click", needle: "it tends to grow", text: "tends", group: "confident-wrong",
    expect: { targetQueries: ["tends"], forbidConfidentSenseIds: ["mw:tend:verb:1"], rawSense: { includes: "used to describe what often happens" } },
    why: "`tend to` = be likely to. MW's entry has that sense in a usage note; normalization used to drop such senses, so `give your attention to` was the only sense left and it was auto-resolved. Fixed by Batch 2C (note senses are kept); now a permanent guard." },

  // Found by the Batch 2C re-sweep (the first audit under-counted): the same mechanism as `large` (one sense survives, zero evidence).
  { id: "per-cent", kind: "click", needle: "per cent", text: "cent", group: "confident-wrong",
    expect: { targetQueries: ["percent"], mustPromote: "percent", forbidConfidentSenseIds: ["mw:cent:noun:1"] },
    why: "`per cent` is a percentage. MW lists it as a spelling variant of `percent` (`vrs`), but discovery used to read only headwords, run-ons and stems, so no unit formed and `cent` was explained as money. Repaired by variant discovery (target layer): the target is `percent`, promoted because the words are one word." },
  { id: "affected", kind: "click", needle: "discounts to the people most affected", text: "affected", group: "confident-wrong",
    expect: { targetQueries: ["affected"], forbidConfidentSenseIds: ["mw:affected:adjective:1"] },
    why: "`most affected` is the participle of `affect` (influenced). The adjective `Not natural or genuine` is auto-resolved with zero contextual evidence." },

  // ---- Final audit (2026-11-12): failures found by the fresh holdout and the systematic selection sweep. KNOWN until a repair is approved.
  // These sentences come from the HOLDOUT passages (benchmarks/semantic-holdout) unless noted; they document failures, they are not tuning targets.
  { id: "funding", kind: "click", needle: "Funding has been a constant worry", text: "funding", group: "confident-wrong",
    expect: { targetQueries: ["funding"], forbidConfidentSenseIds: ["mw:fund:verb:1"] },
    why: "`Funding` is a noun here. MW lists `funding` only as an inflection of the VERB `fund`, so form filtering used to leave one verb sense, which resolved as a sole candidate. Repaired: strong grammatical evidence may VETO what form filtering left (the filtered noun senses return as candidates); it never proves a sense." },
  { id: "make-up", kind: "click", needle: "fully makes up for lost sleep", text: "makes", group: "phrasal-syntax",
    expect: { targetQueries: ["make up"], mustPromote: "make up" },
    why: "CORRECTED (2026-11-12). The audit first reported this as a wrong nested promotion. MW's own `make up` unit CONTAINS the `make up for` sense (mw:make:verb:62, example `make up for lost time`), so promoting `make up` follows the source and nothing is claimed (the sense stays uncertain). Kept as a guard; an outside-knowledge judgement is not source evidence." },
  { id: "cut-down", kind: "click", needle: "Cutting down on commuting saves time", text: "cutting", group: "phrasal-syntax",
    expect: { targetQueries: ["cut down"], mustPromote: "cut down" },
    why: "CORRECTED (2026-11-12). MW's own `cut down` unit contains `use less or do less of something` (mw:cut:verb:40, `cut down on smoking`). Same correction as `make-up`." },
  { id: "sel-the-new", kind: "select", needle: "the new lanes are full again", text: "the new", group: "explicit-selection",
    expect: { honest: true }, why: "G (REPAIRED, explicit-selection claim): MW lists `the new` as a phrase entry; the selection is the ordinary words `the new lanes`. An exact match to any MW phrase (including function-word fragments) is claimed as the unit with a confident sense." },
  { id: "sel-in-one", kind: "select", needle: "in one area while residents elsewhere", text: "in one", group: "explicit-selection",
    expect: { honest: true }, why: "G: compositional `in one area`; MW phrase entry `in one` is claimed with a confident sense." },
  { id: "sel-for-short", kind: "select", needle: "for short journeys", text: "for short", group: "explicit-selection",
    expect: { honest: true }, why: "G: compositional `for short journeys`; MW `for short` (an abbreviation marker) is claimed. The same unit is only OFFERED for a click (role secondary), so the selection path is stricter-looking but weaker." },
  { id: "sel-the-best", kind: "select", needle: "the best advice is simple", text: "the best", group: "explicit-selection",
    expect: { honest: true }, why: "G: compositional `the best advice`; MW phrase `(all) the best` is claimed with a confident sense." },
  { id: "sel-more-than", kind: "select", needle: "do more than make daily life", text: "more than", group: "explicit-selection",
    expect: { noConfidentSense: true }, why: "G (REPAIRED, sole-candidate rule for explicit selections): target confidence does not create sense confidence. `more than` is independently supported by the click-role evidence (primary for a click on `than`, no standalone support), and its only MW sense (`to a great degree: very, extremely`, as in `more than happy`) resolves as a SOLE candidate. The sentence uses the ordinary comparative (`do more than make ...`). Two weak layers agree: a weak target claim and zero sense evidence. Now: the target stays supported (click-role evidence) but the sole sense, with zero positive contextual sense evidence, stays a chooser and the learner's pick is learner-selected. Expectation: no confident sense; the supported target identity is allowed by the approved invariant (supported target + unresolved sense), so this row does not use `honest`." },

  // ---- 2. false promotion (click) ---------------------------------------------------------------------------------------------
  { id: "harder", kind: "click", needle: "hit harder by the extra cost", text: "harder", group: "false-promotion",
    expect: { targetQueries: ["harder"], forbidPromoted: ["hard by"], mustOffer: "hard by", forbidConfidentSenseIds: ["mw:hard-by:phrase:1"] },
    why: "`harder` is a comparative adverb (hit harder); `by` introduces the agent. `hard by` = `next to` is not in the sentence." },
  { id: "grew", kind: "click", needle: "traffic grew on the roads", text: "grew", group: "false-promotion",
    expect: { targetQueries: ["grew"], forbidPromoted: ["grow on"], mustOffer: "grow on", forbidConfidentSenseIds: ["mw:grow:verb:14"] },
    why: "`on the roads` is a prepositional phrase; MW's phrasal verb `grow on` (= come to be liked) is a different construction." },
  { id: "live", kind: "click", needle: "live in the suburbs", text: "live", group: "false-promotion",
    expect: { targetQueries: ["live"], forbidPromoted: ["live in"], mustOffer: "live in" },
    why: "`live` + `in the suburbs` is an ordinary verb with a locative phrase; MW's `live in` is a different (adjectival) unit." },
  { id: "work", kind: "click", needle: "work in favour of poorer residents", text: "work", group: "false-promotion",
    expect: { targetQueries: ["work"], forbidPromoted: ["work in"], mustOffer: "work in" },
    why: "`work in favour of` is `work` + `in favour of`; `work in` (= include) is not intended." },
  { id: "went", kind: "click", needle: "went on strike", text: "went", group: "false-promotion",
    expect: { targetQueries: ["went"], forbidPromoted: ["go on"], mustOffer: "go on" },
    why: "`went on strike`: `go on` (= continue) is not the meaning; the idiom is `go on strike`." },
  { id: "farther-click", kind: "click", needle: "move farther from work", text: "farther", group: "false-promotion",
    expect: { targetQueries: ["farther"], forbidPromoted: ["far from"] },
    why: "The existing `farther from` click regression (kept here as a guard in the same benchmark)." },

  // ---- 3. phrasal-verb POSITIVE controls: the verified unit IS the meaning ----------------------------------------------------------
  { id: "took-place", kind: "click", needle: "took place in Los Angeles", text: "took", group: "phrasal-syntax", expect: { mustPromote: "take place" }, why: "`take place` = happen." },
  { id: "taken-place", kind: "click", needle: "has taken place", text: "taken", group: "phrasal-syntax", expect: { mustPromote: "take place" }, why: "`take place` = happen." },
  { id: "point-out", kind: "click", needle: "point out that", text: "point", group: "phrasal-syntax", expect: { mustPromote: "point out" }, why: "`point out` = mention." },
  { id: "lead-to", kind: "click", needle: "lead to opposite results", text: "lead", group: "offered-unit",
    expect: { targetQueries: ["lead"], forbidPromoted: ["lead to"], mustOffer: "lead to", forbidConfidentSenseIds: ["mw:lead:verb:14"], inspectOffer: { senseIds: ["mw:lead:verb:14"] } },
    why: "CONTRACT CHANGE (approved 2026-11-12). `lead to` is a legitimate unit, but MW cannot show that THIS sentence instantiates it rather than `lead` + `to opposite results`. Capability boundary: the click stays `lead`, the unit is discovered and offered (`Also here`), never auto-claimed; opening it deliberately reaches its exact sense; nothing of the unit is saved silently." },
  { id: "builds-up", kind: "click", needle: "traffic builds up", text: "builds", group: "phrasal-syntax", expect: { mustPromote: "build up" }, why: "`build up` = increase." },
  { id: "look-for", kind: "click", needle: "look for ways round them", text: "look", group: "offered-unit",
    expect: { targetQueries: ["look"], forbidPromoted: ["look for"], mustOffer: "look for", inspectOffer: { senseIds: ["mw:look:verb:20"] } },
    why: "CONTRACT CHANGE (approved 2026-11-12). `look for` is a legitimate unit; the same capability boundary as `lead to`: the click stays `look`, the unit is offered, reachable, never auto-claimed." },
  { id: "depending-on", kind: "click", needle: "depending on what it pays for", text: "depending", group: "offered-unit",
    expect: { targetQueries: ["depending"], forbidPromoted: ["depend on"], mustOffer: "depend on", inspectOffer: { senseIds: ["mw:depend:verb:1"] } },
    why: "Same class as `lead to` / `look for`: a legitimate prepositional unit, offered, not claimed." },
  { id: "rather-than", kind: "click", needle: "rather than a replacement", text: "rather", group: "phrasal-syntax", expect: { mustPromote: "rather than" }, why: "`rather than` is a function-word unit the standalone word cannot represent." },
  { id: "air-conditioning", kind: "click", needle: "air conditioning and place", text: "conditioning", group: "phrasal-syntax", expect: { mustPromote: "air conditioning" }, why: "`conditioning` alone does not mean this." },

  // ---- 4. chooser coverage ---------------------------------------------------------------------------------------------------------------
  { id: "counts", kind: "click", needle: "What counts is where", text: "counts", group: "chooser-coverage",
    expect: { targetQueries: ["counts"], coverage: { senseIds: ["mw:count:verb:7"], topN: 4 } },
    why: "`What counts is…` = what matters (`To have value or importance`). The 26-candidate chooser shows four NOUN senses." },
  { id: "charges", kind: "click", needle: "Charges also tempt people", text: "charges", group: "chooser-coverage",
    expect: { targetQueries: ["charges"], coverage: { senseIds: ["mw:charge:noun:4"], topN: 4 } },
    why: "`Charges` = amounts of money asked for (noun). The 21-candidate chooser shows four VERB senses." },

  // ---- 5. explicit selection ------------------------------------------------------------------------------------------------------------
  // A. verified lexical unit: the span MAY resolve as the unit.
  { id: "sel-taken-place", kind: "select", needle: "has taken place", text: "taken place", group: "explicit-selection", expect: { resolveUnit: "take place" }, why: "A: a verified phrasal unit." },
  { id: "sel-air-conditioning", kind: "select", needle: "air conditioning and place", text: "air conditioning", group: "explicit-selection", expect: { resolveUnit: "air conditioning" }, why: "A: a verified compound unit." },
  // B. compositional span that normalises to an idiom.
  { id: "sel-farther-from", kind: "select", needle: "move farther from work", text: "farther from", group: "explicit-selection",
    expect: { forbidUnit: ["far from"], forbidConfidentSenseIds: ["mw:far-from:phrase:1"] },
    why: "B: `farther from work` is physical distance. Selecting the two words is surface intent, not the idiom `far from` = certainly not." },
  // C. the selection overlaps a dictionary unit, but the sentence uses the words compositionally.
  { id: "sel-harder-by", kind: "select", needle: "hit harder by the extra cost", text: "harder by", group: "explicit-selection",
    expect: { forbidUnit: ["hard by"], forbidConfidentSenseIds: ["mw:hard-by:phrase:1"] }, why: "C: `harder by` normalises to `hard by` (= next to)." },
  { id: "sel-live-in", kind: "select", needle: "live in the suburbs", text: "live in", group: "explicit-selection",
    expect: { forbidUnit: ["live in"] }, why: "C: `live in` is MW's adjective `live-in` (= living where you work)." },
  { id: "sel-work-in", kind: "select", needle: "work in favour of poorer residents", text: "work in", group: "explicit-selection",
    expect: { forbidUnit: ["work in"] }, why: "C: `work in` (= include) is not in the sentence." },
  { id: "sel-grew-on", kind: "select", needle: "traffic grew on the roads", text: "grew on", group: "explicit-selection",
    expect: { forbidUnit: ["grow on"], forbidConfidentSenseIds: ["mw:grow:verb:14"] }, why: "C: `grow on` (= become more appealing) is not in the sentence." },
  { id: "sel-went-on", kind: "select", needle: "went on strike", text: "went on", group: "explicit-selection",
    expect: { forbidUnit: ["go on"] }, why: "C: `go on` (= continue) is not the meaning of `went on strike`." },
  // F. a legitimate unit Wordly cannot tell from ordinary syntax: the selection stays the surface, the unit is offered, never claimed.
  { id: "sel-lead-to", kind: "select", needle: "can lead to opposite results", text: "lead to", group: "explicit-selection",
    expect: { forbidUnit: ["lead to"], mustOffer: "lead to", inspectOffer: { senseIds: ["mw:lead:verb:14"] } }, why: "F: `lead to` is a real unit; selecting its words is surface intent, not proof this sentence uses it. Offered, reachable, not claimed." },
  { id: "sel-look-for", kind: "select", needle: "look for ways round them", text: "look for", group: "explicit-selection",
    expect: { forbidUnit: ["look for"], mustOffer: "look for", inspectOffer: { senseIds: ["mw:look:verb:20"] } }, why: "F: same class as `lead to`." },
  // D. no dictionary unit: honest, never an invented lexical identity.
  { id: "sel-realistic-alternative", kind: "select", needle: "a realistic alternative", text: "realistic alternative", group: "explicit-selection", expect: { honest: true }, why: "D: an adjective + noun collocation; no unit." },
  { id: "sel-move-farther", kind: "select", needle: "move farther from work", text: "move farther", group: "explicit-selection", expect: { honest: true }, why: "D: verb + comparative; no unit." },
  // E. several independently meaningful words: constituent support is more honest than one lexical unit.
  { id: "sel-went-on-strike", kind: "select", needle: "went on strike", text: "went on strike", group: "explicit-selection", expect: { honest: true, constituents: ["went", "strike"] }, why: "E: `go on strike` is only MENTIONED by MW (no sense); the span must not become `go on` and `went`/`strike` each have their own senses." },
  { id: "sel-hit-harder", kind: "select", needle: "hit harder by the extra cost", text: "hit harder", group: "explicit-selection", expect: { honest: true, constituents: ["hit", "harder"] }, why: "E: verb + comparative; constituents are independently supported." },
];
