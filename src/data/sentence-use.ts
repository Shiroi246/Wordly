/**
 * Sentence Use experiment: learners write their own sentence for a meaning. No
 * evaluation of any kind (no AI, no correctness claim). Available only for this
 * small controlled subset, keyed by exact sense id; every other saved meaning
 * is never asked to write.
 *
 * `example` is the single controlled example revealed by "Need help?" and shown
 * after the learner submits.
 */
export interface SentenceUse {
  example: string;
}

export const SENTENCE_USE: Record<string, SentenceUse> = {
  "prototype:reluctant:adj:1": { example: "I’m reluctant to buy a new car because it is too expensive." },
  "prototype:integrated:adj:1": { example: "The city built an integrated ticket system, so one card works on buses and trains." },
  // contribute — the "help cause something to happen" sense only
  "mw:contribute:verb:2": { example: "Lack of sleep can contribute to low energy during the day." },
};
