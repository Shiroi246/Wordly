/**
 * Golden cases for Wordly's contextual exact-sense resolution.
 *
 * Ground truth method: each expected sense was chosen by a human reading the
 * actual Merriam-Webster Learner's candidate senses for the clicked form (the
 * same entries the Reading resolver receives) and the sentence. The machine
 * assertion is the stable exact-sense id `mw:{lemma}:{pos}:{position}`.
 * `expectedDefinition` pins the start of that sense's dictionary text, so a
 * dictionary update that renumbers senses is reported as a case-integrity
 * problem rather than being mistaken for a resolver change.
 *
 * Keep this file erasable-TypeScript only (types/interfaces, no enums): the
 * benchmark runner loads it with Node's built-in type stripping.
 *
 * Adding a case: pick a real sentence, run
 *   node scripts/sense-benchmark.mjs --candidates <form>
 * read the candidates, then add the case. Never copy the resolver's answer.
 *
 * Deliberately excluded (ground truth not reliable):
 * - pollution (noun:1 and noun:2 are near-duplicates in this context)
 * - commuter(s) (not in the Learner's dictionary; curated in Reading)
 * - affect (verb:1 / verb:2 near-duplicates)
 * - "transport systems" (transport noun:1 and noun:4 are near-duplicates)
 * - point out / carry out (several adjacent phrasal senses fit; no single answer)
 */

export type SenseCategory =
  | "easy"
  | "inflection"
  | "polysemy"
  | "collocation"
  | "pos-ambiguity"
  | "phrasal";

export interface GoldenCase {
  id: string;
  /** The word exactly as a learner would click it. */
  clickedForm: string;
  expectedLemma: string;
  /** The sentence the click sits in (the Reading sentence, or a custom one). */
  context: string;
  /** "reading": verbatim sentence from the Urban Transport passage. */
  source: "reading" | "custom";
  expectedSenseId: string;
  /** Start of the expected sense's dictionary definition (drift guard). */
  expectedDefinition: string;
  /** Human-readable meaning, for audit. */
  expectedGloss: string;
  categories: SenseCategory[];
  note?: string;
}

const R = "reading" as const;
const C = "custom" as const;

export const CASES: GoldenCase[] = [
  // --- Easy controls -------------------------------------------------------
  {
    id: "resident-city",
    clickedForm: "residents",
    expectedLemma: "resident",
    context: "Many residents of the city travel to work by bus.",
    source: C,
    expectedSenseId: "mw:resident:noun:1",
    expectedDefinition: "Someone who lives in a particular place",
    expectedGloss: "a person who lives in a place",
    categories: ["easy", "inflection"],
  },
  {
    id: "revenue-company",
    clickedForm: "revenue",
    expectedLemma: "revenue",
    context: "The company's annual revenue rose by ten percent.",
    source: C,
    expectedSenseId: "mw:revenue:noun:1",
    expectedDefinition: "Money that is made by or paid to a business",
    expectedGloss: "money a business or organization makes",
    categories: ["easy"],
  },
  {
    id: "planners-urban",
    clickedForm: "planners",
    expectedLemma: "planner",
    context: "Urban planners are also paying greater attention to cycling and walking.",
    source: R,
    expectedSenseId: "mw:planner:noun:2",
    expectedDefinition: "A person whose job is to plan the growth and development",
    expectedGloss: "a person who plans the growth of a town or city",
    categories: ["easy", "inflection"],
  },
  {
    id: "critics-charges",
    clickedForm: "critics",
    expectedLemma: "critic",
    context:
      "Critics, however, point out that such charges may disproportionately affect lower-income workers who have few alternatives.",
    source: R,
    expectedSenseId: "mw:critic:noun:2",
    expectedDefinition: "A person who disapproves of someone or something",
    expectedGloss: "a person who disapproves of / criticizes something",
    categories: ["easy", "inflection"],
  },
  {
    id: "supporters-argue",
    clickedForm: "supporters",
    expectedLemma: "supporter",
    context:
      "Supporters argue that these policies can reduce traffic and generate revenue for public transport.",
    source: R,
    expectedSenseId: "mw:supporter:noun:1",
    expectedDefinition: "A person who supports an idea, a politician, a cause",
    expectedGloss: "a person who supports an idea or cause",
    categories: ["easy", "inflection"],
  },
  {
    id: "drivers-pay",
    clickedForm: "drivers",
    expectedLemma: "driver",
    context:
      "Congestion charges, for example, require drivers to pay when entering busy parts of a city.",
    source: R,
    expectedSenseId: "mw:driver:noun:1",
    expectedDefinition: "A person who drives a car, truck",
    expectedGloss: "a person who drives a car",
    categories: ["easy", "inflection"],
  },
  {
    id: "reduce-traffic",
    clickedForm: "reduce",
    expectedLemma: "reduce",
    context:
      "Supporters argue that these policies can reduce traffic and generate revenue for public transport.",
    source: R,
    expectedSenseId: "mw:reduce:verb:1",
    expectedDefinition: "To make (something) smaller in size, amount, number",
    expectedGloss: "make something smaller or less",
    categories: ["easy"],
  },
  {
    id: "introduced-measures",
    clickedForm: "introduced",
    expectedLemma: "introduce",
    context: "Some governments have therefore introduced measures to discourage private car use.",
    source: R,
    expectedSenseId: "mw:introduce:verb:2",
    expectedDefinition: "To cause (something) to begin to be used for the first time",
    expectedGloss: "bring something into use for the first time",
    categories: ["inflection", "collocation"],
  },
  {
    id: "measures-noun-action",
    clickedForm: "measures",
    expectedLemma: "measure",
    context: "Some governments have therefore introduced measures to discourage private car use.",
    source: R,
    expectedSenseId: "mw:measure:noun:4",
    expectedDefinition: "An action planned or taken to achieve a desired result",
    expectedGloss: "an action taken to achieve a result",
    categories: ["inflection", "polysemy", "pos-ambiguity", "collocation"],
  },

  // --- Polysemy: remain ----------------------------------------------------
  {
    id: "remain-reluctant",
    clickedForm: "remain",
    expectedLemma: "remain",
    context:
      "If services are expensive, inconvenient, or poorly connected, residents may remain reluctant to change their travel habits.",
    source: R,
    expectedSenseId: "mw:remain:verb:4",
    expectedDefinition: "To continue in a specified state, condition, or position",
    expectedGloss: "continue to be / stay in the same state or condition",
    categories: ["polysemy", "collocation"],
    note: "Confirmed live failure: UI selects remain:verb:1 (be left).",
  },
  {
    id: "remain-tickets",
    clickedForm: "remain",
    expectedLemma: "remain",
    context: "Only a few tickets remain.",
    source: C,
    expectedSenseId: "mw:remain:verb:1",
    expectedDefinition: "To be left when the other parts are gone",
    expectedGloss: "be left when the rest is gone or used",
    categories: ["polysemy"],
  },
  {
    id: "remain-seated",
    clickedForm: "remain",
    expectedLemma: "remain",
    context: "Please remain seated until the plane stops.",
    source: C,
    expectedSenseId: "mw:remain:verb:4",
    expectedDefinition: "To continue in a specified state, condition, or position",
    expectedGloss: "continue to be in a position",
    categories: ["polysemy", "collocation"],
  },
  {
    id: "remain-london",
    clickedForm: "remain",
    expectedLemma: "remain",
    context: "He decided to remain in London after the others had left.",
    source: C,
    expectedSenseId: "mw:remain:verb:3",
    expectedDefinition: "To stay in the same place or with the same person or group",
    expectedGloss: "stay in the same place",
    categories: ["polysemy"],
  },

  // --- Polysemy: leave -----------------------------------------------------
  {
    id: "leave-cars-home",
    clickedForm: "leave",
    expectedLemma: "leave",
    context: "Reliable bus and rail networks can encourage commuters to leave their cars at home.",
    source: R,
    expectedSenseId: "mw:leave:verb:8",
    expectedDefinition: "To go away and allow or cause (something or someone) to remain",
    expectedGloss: "put/keep something somewhere and go away",
    categories: ["polysemy", "collocation"],
    note: "Not 'go away from a place' (verb:1): the cars stay at home; the commuters go.",
  },
  {
    id: "leave-umbrella",
    clickedForm: "left",
    expectedLemma: "leave",
    context: "She left her umbrella on the train.",
    source: C,
    expectedSenseId: "mw:leave:verb:9",
    expectedDefinition: "To go away and forget or neglect to take (something)",
    expectedGloss: "go away and forget to take something",
    categories: ["polysemy", "inflection"],
  },
  {
    id: "leave-train",
    clickedForm: "leaves",
    expectedLemma: "leave",
    context: "The train leaves the station at six o'clock.",
    source: C,
    expectedSenseId: "mw:leave:verb:1",
    expectedDefinition: "To go away from (a place)",
    expectedGloss: "go away from a place",
    categories: ["polysemy", "inflection"],
  },
  {
    id: "leave-job",
    clickedForm: "left",
    expectedLemma: "leave",
    context: "She left her job last year to travel.",
    source: C,
    expectedSenseId: "mw:leave:verb:5",
    expectedDefinition: "To give up or stop having (a job, position, etc.)",
    expectedGloss: "stop having a job",
    categories: ["polysemy", "inflection"],
  },
  {
    id: "leave-noun-maternity",
    clickedForm: "leave",
    expectedLemma: "leave",
    context: "She is on maternity leave until June.",
    source: C,
    expectedSenseId: "mw:leave:noun:1",
    expectedDefinition: "A period of time when someone has special permission to be away",
    expectedGloss: "time officially away from work",
    categories: ["polysemy", "pos-ambiguity"],
  },

  // --- Polysemy / POS: charge, transport, support, point, issue, measure ----
  {
    id: "charge-noun-fee",
    clickedForm: "charges",
    expectedLemma: "charge",
    context:
      "Critics, however, point out that such charges may disproportionately affect lower-income workers who have few alternatives.",
    source: R,
    expectedSenseId: "mw:charge:noun:4",
    expectedDefinition: "An amount of money that someone asks for in return for",
    expectedGloss: "an amount of money asked for a service",
    categories: ["polysemy", "pos-ambiguity", "inflection"],
  },
  {
    id: "charge-verb-accuse",
    clickedForm: "charged",
    expectedLemma: "charge",
    context: "She was charged with theft.",
    source: C,
    expectedSenseId: "mw:charge:verb:3",
    expectedDefinition: "To formally accuse (someone) of a crime",
    expectedGloss: "formally accuse of a crime",
    categories: ["polysemy", "pos-ambiguity", "inflection"],
  },
  {
    id: "charge-verb-battery",
    clickedForm: "charge",
    expectedLemma: "charge",
    context: "Charge your phone before the trip.",
    source: C,
    expectedSenseId: "mw:charge:verb:1",
    expectedDefinition: "To give an amount of electricity to (something)",
    expectedGloss: "put electricity into a battery/device",
    categories: ["polysemy", "pos-ambiguity"],
  },
  {
    id: "charge-in-charge-of",
    clickedForm: "charge",
    expectedLemma: "charge",
    context: "He is in charge of the project.",
    source: C,
    expectedSenseId: "mw:charge:noun:3",
    expectedDefinition: "The responsibility of managing or watching over something",
    expectedGloss: "responsibility for managing something",
    categories: ["polysemy", "collocation"],
  },
  {
    id: "transport-verb",
    clickedForm: "transport",
    expectedLemma: "transport",
    context: "Trucks transport goods across the country.",
    source: C,
    expectedSenseId: "mw:transport:verb:1",
    expectedDefinition: "To carry (someone or something) from one place to another",
    expectedGloss: "carry people or things from one place to another",
    categories: ["pos-ambiguity", "polysemy"],
  },
  {
    id: "transport-noun-act",
    clickedForm: "transport",
    expectedLemma: "transport",
    context: "The transport of goods by sea is cheap.",
    source: C,
    expectedSenseId: "mw:transport:noun:1",
    expectedDefinition: "The act or process of moving people or things",
    expectedGloss: "the act of moving people or things",
    categories: ["pos-ambiguity", "polysemy"],
  },
  {
    id: "support-noun-emotional",
    clickedForm: "support",
    expectedLemma: "support",
    context: "She gave her sister emotional support during the exams.",
    source: C,
    expectedSenseId: "mw:support:noun:2",
    expectedDefinition: "The act of helping someone by giving love, encouragement",
    expectedGloss: "help given through love and encouragement",
    categories: ["pos-ambiguity", "polysemy", "collocation"],
  },
  {
    id: "support-verb-evidence",
    clickedForm: "support",
    expectedLemma: "support",
    context: "The new data support her theory.",
    source: C,
    expectedSenseId: "mw:support:verb:7",
    expectedDefinition: "To provide evidence for (something)",
    expectedGloss: "provide evidence that something is true",
    categories: ["pos-ambiguity", "polysemy"],
  },
  {
    id: "support-verb-hold-up",
    clickedForm: "support",
    expectedLemma: "support",
    context: "Thick pillars support the roof.",
    source: C,
    expectedSenseId: "mw:support:verb:6",
    expectedDefinition: "To hold (something or someone) up",
    expectedGloss: "hold something up so it does not fall",
    categories: ["pos-ambiguity", "polysemy"],
  },
  {
    id: "point-noun-main",
    clickedForm: "point",
    expectedLemma: "point",
    context: "What is the main point of the article?",
    source: C,
    expectedSenseId: "mw:point:noun:3",
    expectedDefinition: "The main or most important idea of something",
    expectedGloss: "the main idea of what is said or written",
    categories: ["polysemy", "collocation"],
  },
  {
    id: "point-noun-time",
    clickedForm: "point",
    expectedLemma: "point",
    context: "At that point, the train suddenly stopped.",
    source: C,
    expectedSenseId: "mw:point:noun:7",
    expectedDefinition: "A particular time or a particular stage",
    expectedGloss: "a particular moment or stage",
    categories: ["polysemy", "collocation"],
  },
  {
    id: "point-noun-score",
    clickedForm: "point",
    expectedLemma: "point",
    context: "Our team scored a point in the final minute.",
    source: C,
    expectedSenseId: "mw:point:noun:9",
    expectedDefinition: "A unit that is used to score a game or contest",
    expectedGloss: "a unit of score in a game",
    categories: ["polysemy", "collocation"],
  },
  {
    id: "point-verb-finger",
    clickedForm: "pointed",
    expectedLemma: "point",
    context: "He pointed at the map to show us the route.",
    source: C,
    expectedSenseId: "mw:point:verb:1",
    expectedDefinition: "To show someone where to look by moving your finger",
    expectedGloss: "show where to look by pointing a finger",
    categories: ["polysemy", "pos-ambiguity", "inflection"],
  },
  {
    id: "issue-noun-topic",
    clickedForm: "issue",
    expectedLemma: "issue",
    context: "Climate change is an important issue for young voters.",
    source: C,
    expectedSenseId: "mw:issue:noun:1",
    expectedDefinition: "Something that people are talking about, thinking about",
    expectedGloss: "an important subject or topic",
    categories: ["polysemy"],
  },
  {
    id: "issue-noun-magazine",
    clickedForm: "issue",
    expectedLemma: "issue",
    context: "The latest issue of the magazine comes out on Friday.",
    source: C,
    expectedSenseId: "mw:issue:noun:2",
    expectedDefinition: "The version of a newspaper, magazine, etc.",
    expectedGloss: "one published edition of a magazine",
    categories: ["polysemy"],
  },
  {
    id: "issue-verb-announce",
    clickedForm: "issued",
    expectedLemma: "issue",
    context: "The government issued a warning about the storm.",
    source: C,
    expectedSenseId: "mw:issue:verb:3",
    expectedDefinition: "To announce (something) in a public and official way",
    expectedGloss: "announce something publicly and officially",
    categories: ["polysemy", "pos-ambiguity", "inflection"],
  },
  {
    id: "measure-verb-size",
    clickedForm: "measure",
    expectedLemma: "measure",
    context: "Scientists measure the temperature of the ocean every day.",
    source: C,
    expectedSenseId: "mw:measure:verb:1",
    expectedDefinition: "To find out the size, length, or amount of (something)",
    expectedGloss: "find out the size or amount of something",
    categories: ["pos-ambiguity", "polysemy"],
  },
  {
    id: "revenue-government",
    clickedForm: "revenue",
    expectedLemma: "revenue",
    context: "The government raised revenue by increasing taxes on fuel.",
    source: C,
    expectedSenseId: "mw:revenue:noun:2",
    expectedDefinition: "Money that is collected for public use by a government",
    expectedGloss: "money a government collects through taxes",
    categories: ["polysemy"],
  },

  // --- Inflection / POS in Reading sentences -------------------------------
  {
    id: "increases-verb",
    clickedForm: "increases",
    expectedLemma: "increase",
    context:
      "Heavy traffic not only increases journey times but also contributes to air pollution and reduces the quality of life in urban areas.",
    source: R,
    expectedSenseId: "mw:increase:verb:2",
    expectedDefinition: "To make (something) larger or greater in size",
    expectedGloss: "make something larger or greater",
    categories: ["inflection", "pos-ambiguity"],
  },
  {
    id: "expanding-public-transport",
    clickedForm: "expanding",
    expectedLemma: "expand",
    context: "However, simply expanding public transport may not be enough.",
    source: R,
    expectedSenseId: "mw:expand:verb:2",
    expectedDefinition: "To cause (something) to increase in size, range, or amount",
    expectedGloss: "make something bigger",
    categories: ["inflection", "polysemy"],
  },
  {
    id: "alternatives-provide",
    clickedForm: "alternatives",
    expectedLemma: "alternative",
    context:
      "Dedicated cycle lanes and pedestrian-friendly streets can provide affordable alternatives for short journeys.",
    source: R,
    expectedSenseId: "mw:alternative:noun:1",
    expectedDefinition: "Something that can be chosen instead of something else",
    expectedGloss: "something you can choose instead",
    categories: ["inflection", "pos-ambiguity", "collocation"],
  },

  // --- Collocation / context dependence ------------------------------------
  {
    id: "contribute-pollution",
    clickedForm: "contributes",
    expectedLemma: "contribute",
    context:
      "Heavy traffic not only increases journey times but also contributes to air pollution and reduces the quality of life in urban areas.",
    source: R,
    expectedSenseId: "mw:contribute:verb:2",
    expectedDefinition: "To help to cause something to happen",
    expectedGloss: "help cause something to happen",
    categories: ["inflection", "polysemy", "collocation"],
    note: "Manually verified correct in the UI before this benchmark existed.",
  },
  {
    id: "contribute-money",
    clickedForm: "contributed",
    expectedLemma: "contribute",
    context: "Several donors contributed money to the school.",
    source: C,
    expectedSenseId: "mw:contribute:verb:1",
    expectedDefinition: "To give (something, such as money, goods, or time)",
    expectedGloss: "give money or help to a cause",
    categories: ["inflection", "polysemy", "collocation"],
  },
  {
    id: "contribute-to-fund",
    clickedForm: "contributed",
    expectedLemma: "contribute",
    context: "Volunteers contributed to the flood relief fund every month.",
    source: C,
    expectedSenseId: "mw:contribute:verb:1",
    expectedDefinition: "To give (something, such as money, goods, or time)",
    expectedGloss: "give money to a fund",
    categories: ["inflection", "polysemy", "collocation"],
    note: "'contribute to' with the donation sense: probes over-generalizing 'contribute to' = cause.",
  },
  {
    id: "generate-revenue",
    clickedForm: "generate",
    expectedLemma: "generate",
    context:
      "Supporters argue that these policies can reduce traffic and generate revenue for public transport.",
    source: R,
    expectedSenseId: "mw:generate:verb:1",
    expectedDefinition: "To produce (something) or cause (something) to be produced",
    expectedGloss: "produce something",
    categories: ["collocation", "polysemy"],
  },
  {
    id: "provide-alternatives",
    clickedForm: "provide",
    expectedLemma: "provide",
    context:
      "Dedicated cycle lanes and pedestrian-friendly streets can provide affordable alternatives for short journeys.",
    source: R,
    expectedSenseId: "mw:provide:verb:1",
    expectedDefinition: "To make (something) available",
    expectedGloss: "supply something that is wanted or needed",
    categories: ["collocation", "polysemy"],
  },
  {
    id: "encourage-commuters",
    clickedForm: "encourage",
    expectedLemma: "encourage",
    context: "Reliable bus and rail networks can encourage commuters to leave their cars at home.",
    source: R,
    expectedSenseId: "mw:encourage:verb:3",
    expectedDefinition: "To make (someone) more likely to do something",
    expectedGloss: "make someone more likely to do something",
    categories: ["collocation", "polysemy"],
  },
  {
    id: "discourage-car-use",
    clickedForm: "discourage",
    expectedLemma: "discourage",
    context: "Some governments have therefore introduced measures to discourage private car use.",
    source: R,
    expectedSenseId: "mw:discourage:verb:3",
    expectedDefinition: "To try to make people not want to do (something)",
    expectedGloss: "try to make people not want to do something",
    categories: ["collocation", "polysemy"],
    note: "Medium confidence: verb:2 (make less likely to happen) is a near rival.",
  },
  {
    id: "adopted-solution",
    clickedForm: "adopted",
    expectedLemma: "adopt",
    context: "One solution adopted by many cities is to improve public transport.",
    source: R,
    expectedSenseId: "mw:adopt:verb:2",
    expectedDefinition: "To begin to use or have (a different manner, method, etc.)",
    expectedGloss: "begin to use a method or approach",
    categories: ["inflection", "collocation", "polysemy"],
    note: "Medium confidence: verb:5 (formally accept a proposal) is a near rival.",
  },

  // --- Multiword (verb + preposition) behaviour ---------------------------
  {
    id: "result-in-delays",
    clickedForm: "result",
    expectedLemma: "result",
    context: "Poor planning can result in long delays.",
    source: C,
    expectedSenseId: "mw:result:verb:2",
    expectedDefinition: "To cause (something) to happen",
    expectedGloss: "cause something to happen (result in)",
    categories: ["phrasal", "pos-ambiguity", "collocation"],
  },
  {
    id: "result-from-tiredness",
    clickedForm: "result",
    expectedLemma: "result",
    context: "Many accidents result from driver tiredness.",
    source: C,
    expectedSenseId: "mw:result:verb:1",
    expectedDefinition: "To happen because of something else that happened",
    expectedGloss: "happen because of something (result from)",
    categories: ["phrasal", "pos-ambiguity", "collocation"],
  },
];
