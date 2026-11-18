/**
 * Learner-facing short glosses for Practice, keyed by EXACT sense id.
 *
 * A gloss is presentation only: it never creates or merges senses. The saved
 * item and every answer key keep the dictionary sense id and the full
 * dictionary definition. A gloss must still tell two senses of the same word
 * apart (contribute: "give money, time, or help" vs "help cause something to
 * happen"). A sense with no entry falls back to a safe shortening of its
 * dictionary definition (see `learnerGloss`).
 *
 * `example` is an optional short sentence that reinforces the sense after an
 * answer. It is separate from the new-context completion sentences so showing
 * it never gives those away.
 */
export interface PracticeGloss {
  gloss: string;
  example?: string;
}

export const PRACTICE_GLOSSES: Record<string, PracticeGloss> = {
  // Curated target words
  "prototype:reluctant:adj:1": { gloss: "not willing or eager", example: "Many residents are reluctant to give up their cars." },
  "prototype:revenue:noun:1": { gloss: "money received by a business or organization", example: "Charges can generate revenue for public transport." },
  "prototype:congestion:noun:1": { gloss: "too much traffic or crowding", example: "Congestion makes city journeys slower." },
  "prototype:integrated:adj:1": { gloss: "combined into one connected system", example: "An integrated system links buses, trains, and bikes." },
  "prototype:commuter:noun:1": { gloss: "a person who travels regularly to work or study", example: "Commuters travel to work by train." },
  "prototype:disproportionately:adv:1": { gloss: "in a way that is too much or too little compared with others", example: "Charges may disproportionately affect low-income workers." },

  // Controlled phrases
  "prototype:phrase:pay-attention": { gloss: "give careful thought or focus", example: "Planners pay attention to cycling and walking." },
  "prototype:phrase:quality-of-life": { gloss: "how good everyday life is", example: "Heavy traffic reduces the quality of life." },
  "prototype:phrase:public-transport": { gloss: "buses, trains, and similar services for everyone", example: "Cities need reliable public transport." },
  "prototype:phrase:congestion-charge": { gloss: "a fee to drive into a busy area", example: "Drivers pay a congestion charge in the centre." },
  "prototype:phrase:travel-habits": { gloss: "the usual ways someone travels", example: "Residents may not change their travel habits." },

  // Task-verified exact senses for the urban transport passage.
  "mw:allow:verb:4": { gloss: "make it possible for someone or something to do something" },
  "wikt:affordable:adj:b36fb967": { gloss: "not too expensive; reasonably priced" },

  // Dictionary senses
  "mw:pollution:noun:1": { gloss: "harmful contamination of the environment", example: "Air pollution is a problem in many cities." },
  "mw:pollution:noun:2": { gloss: "harmful substances in air, water, or land" },
  "mw:contribute:verb:1": { gloss: "give money, time, or help", example: "Many people contribute to charity." },
  "mw:contribute:verb:2": { gloss: "help cause something to happen", example: "Heavy traffic contributes to air pollution." },
  "mw:contribute:verb:3": { gloss: "write something for a magazine" },
  "mw:system:noun:1": { gloss: "parts that work together as a whole", example: "Transport systems are under pressure." },
  "mw:city:noun:1": { gloss: "a large place where many people live and work", example: "Cities continue to grow." },
  "mw:resident:noun:1": { gloss: "a person who lives in a place", example: "Residents may change their travel habits." },
  "mw:traffic:noun:1": { gloss: "vehicles moving along a road", example: "Heavy traffic increases journey times." },
  "mw:measure:noun:4": { gloss: "an action taken to achieve a result", example: "Governments introduced measures to discourage car use." },
  "mw:transport:noun:1": { gloss: "moving people or things from place to place", example: "Public transport reduces traffic." },
  "mw:introduce:verb:2": { gloss: "start using something for the first time", example: "Some cities introduced congestion charges." },
  "mw:charge:noun:4": { gloss: "money you must pay for something", example: "Congestion charges are paid by drivers." },
  "mw:reduce:verb:1": { gloss: "make smaller" },
  "mw:improve:verb:1": { gloss: "make better" },
  "mw:grow:verb:1": { gloss: "become bigger" },
  "mw:network:noun:1": { gloss: "lines or links that connect to each other" },
  "mw:policy:noun:1": { gloss: "an official set of rules or plans" },
  "mw:solution:noun:1": { gloss: "a way to solve a problem" },
  "mw:alternative:noun:1": { gloss: "another choice" },
  // Selective Context Support POC (cities-congestion): sense-level glosses, shared by Reading and Practice.
  "mw:attractive:adjective:2": { gloss: "appealing; having qualities people like" },
  "mw:relief:noun:2": { gloss: "an easing of a problem" },
  "mw:quality:noun:1": { gloss: "how good or bad something is" },
  "mw:service:noun:1": { gloss: "a system that provides something to the public" },
  "mw:expensive:adjective:1": { gloss: "costing a lot of money" },
  "mw:reliable:adjective:1": { gloss: "able to be trusted" },
  "mw:connected:adjective:1": { gloss: "joined or linked together" },
  "mw:affect:verb:1": { gloss: "have an effect on" },
  "mw:discourage:verb:1": { gloss: "make less confident or hopeful" },
  "mw:discourage:verb:3": { gloss: "try to stop people doing something" },
  "mw:argue:verb:1": { gloss: "give reasons for or against something" },
  "mw:critic:noun:1": { gloss: "someone who judges films, books, or art" },
  "mw:critic:noun:2": { gloss: "someone who disapproves of something" },
  "mw:planner:noun:1": { gloss: "someone who plans things" },
  "mw:planner:noun:2": { gloss: "someone who plans how a town or city grows" },
  "mw:pressure:noun:1": { gloss: "force from pressing on something" },
  "mw:government:noun:1": { gloss: "the people who control a country" },
  "mw:expand:verb:1": { gloss: "become bigger" },
  "mw:private:adjective:1": { gloss: "for one person or group only" },
  "mw:dedicated:adjective:1": { gloss: "very loyal and committed" },
  "mw:dedicated:adjective:2": { gloss: "used for one purpose only" },
  "mw:adopt:verb:2": { gloss: "begin to use" },
};
