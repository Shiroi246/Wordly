// WiktApi spike cases. `context` is the real Reading sentence. `expected` is a human judgement of the
// meaning the passage needs; the regex is only the mechanical check that a candidate carries it.
// The key metric is EXPECTED_SENSE_PRESENT among the filtered candidates, not "the first result looks fine".
export const CASES = [
  { surface: "availability", expectedPos: "noun", expected: "the quality of being available", pattern: /being available/i, context: "Cities must consider local climate, water availability, maintenance costs, and where cooling is needed most." },
  { surface: "environmental", expectedPos: "adjective", expected: "relating to the natural environment", pattern: /environment/i, context: "Green roofs may also help cool buildings and provide additional environmental benefits where ground-level space is limited." },
  { surface: "chatbot", expectedPos: "noun", expected: "software that holds a conversation with a user", pattern: /program.*convers|convers.*program/i, context: "For example, a chatbot might provide a hint, ask the student to explain a choice, or generate a new example after the student has attempted a problem." },
  { surface: "green space", expectedPos: "noun", expected: "an area of grass, trees or parkland in a city", pattern: /area of .*(landscape|parkland|grass|vegetation)/i, context: "In neighbourhoods with limited green space or poorly designed housing, the effects may be even more severe." },
  { surface: "heat island", expectedPos: "noun", expected: "an area warmer than its surroundings", pattern: /hotter than|warmer than/i, context: "As a result, cities can become warmer than the surrounding countryside, an effect commonly known as the urban heat island." },
];

/** The passage's actual phrase is "urban heat island"; asked separately because a selection would be that span. */
export const EXACT_PHRASE_CASES = [
  { surface: "urban heat island", expectedPos: "noun", expected: "an urban area warmer than its surroundings", pattern: /hotter than|warmer than/i, context: "As a result, cities can become warmer than the surrounding countryside, an effect commonly known as the urban heat island." },
];

/** Already usable through MW: routing must stop there and never call WiktApi. */
export const CONTROLS = [
  { surface: "revenue", context: "Supporters argue that these policies can reduce traffic and generate revenue for public transport." },
  { surface: "rather than", context: "One approach is to use AI as a guide rather than a replacement for the learner." },
];
