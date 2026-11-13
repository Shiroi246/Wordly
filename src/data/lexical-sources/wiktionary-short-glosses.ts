/**
 * WORDLY-AUTHORED learning support. This is NOT Wiktionary text.
 *
 * Short learner-facing glosses for the bounded Wiktionary fallback senses, keyed by the EXACT sense
 * id (see `wiktionarySenseIds`). The verbatim source definition stays in the source subset and on
 * every saved item; a short gloss never replaces it, never creates or merges a sense, and never
 * changes an id. Each gloss still tells the senses of its entry apart ("green roof" keeps its three).
 *
 * Same style as `PRACTICE_GLOSSES` (lowercase; Reading capitalises for display). A sense with no entry
 * here simply shows its verbatim source definition. If the source gloss text changes, its derived id
 * changes and its short gloss here stops applying (the sense falls back to the source definition).
 */
export const WIKTIONARY_SHORT_GLOSSES: Record<string, string> = {
  // greenspace
  "wikt:greenspace:noun:97d57be0": "open land in a city, such as a park, that is not built on",
  // green roof (three distinct senses)
  "wikt:green-roof:noun:06abaea0": "a roof covered with plants",
  "wikt:green-roof:noun:ad1595b5": "a roof with solar panels or other energy collectors",
  "wikt:green-roof:noun:8af7b089": "a roof designed to collect rainwater",
  // heat island
  "wikt:heat-island:noun:a5d2ed43": "an area that is hotter than the places around it",
  // Exact-sense enrichment POC: live fallback senses whose source definition is correct but derivationally circular.
  // Deliberately NOT enriched: wikt:densely:adv:cd8e1d47 ("In a dense manner.") is too broad to gloss safely.
  "wikt:availability:noun:a61ddbe8": "the state of being free, ready, or possible to get or use",
  "wikt:efficiently:adv:7c9d7cef": "in a way that gets good results without wasting time or effort",
  "wikt:independently:adv:0506322a": "without depending on or being controlled by someone or something else",
};
