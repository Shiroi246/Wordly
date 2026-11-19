# Learning research applied to test-first Practice — 2026-11-19

Scope: the user requested research and implementation, continuing the test-first trial. These changes remain on the trial branch; default Practice, Day 0/Day 2 and production flags are unchanged. No model-accuracy claim or new proficiency diagnosis is introduced.

## Evidence and decisions

1. **Retrieval, including after success.** Karpicke & Roediger (2008), *The Critical Importance of Retrieval for Learning*, studied foreign-language word pairs; continuing retrieval after successful recall improved delayed retention, whereas continued study did not provide the same benefit. [Paper](https://web.mit.edu/educationgroup/HHMIEducationGroup/wp-content/uploads/2011/04/14-Karpicke-Roediger-2008.pdf). Applied: an optional, bounded second recall pass after all explanations, including initially correct items. Previous answers and feedback are cleared. For three or more items the starting item changes without altering sense identities. One-item practice remains useful, but immediate repetition is not presented as spaced learning across days.

2. **Feedback and spacing in a vocabulary web app.** The 2021 experiment *Spacing, Feedback, and Testing Boost Vocabulary Learning in a Web Application* (79 participants) found benefits for spacing and corrective feedback, with a feedback/testing interaction. [Paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC8638698/). Applied: keep the user-requested short whole-quiz results with the exact correct definition, then allow an explicit meaning reference when stuck. Count helped attempts separately from independent recall. AI failures and uncertainty are still not marked wrong. This paper does not validate Wordly's generated questions or establish that end-of-round feedback is optimal.

3. **Distributed learning, not one magic interval.** Kim & Webb (2022), *The Effects of Spaced Practice on Second Language Learning: A Meta-Analysis*, synthesized 48 experiments (3,411 participants). Spacing helped L2 learning; interval effects depended on retention delay and other study features. Equal and expanding schedules were statistically equivalent in their comparison. [Paper](https://doi.org/10.1111/lang.12479). Applied: completion now explicitly directs learners back to existing scheduled Practice and explains returning on different days. Wordly already has simple review intervals; these are a product policy, not an experimentally optimized personal schedule. Unvalidated AI feedback must not move review dates.

## Product hypotheses, not proven findings about this app

- Ask learners to invent a different situation, from life or imagination, rather than copy the supplied example. Simple English and explanations remain valid. This tests transfer and makes copying less attractive; no personal information is required. The specific prompt's learning benefit has not been measured here.
- Preserve multiple choice without an “I don't know” option as explicitly requested. Plausible distractors must still have one defensible correct answer. “Harder” or “more similar” is not automatically better.
- Do not optimize for getting answers wrong. An unsuccessful attempt needs correction; repeated successful recall also matters. A wrong quiz answer alone does not establish a vocabulary deficit.
- No added timers, streaks, learning-style assignments, mandatory mnemonic pictures, background reminders or new scheduler. These are unnecessary for testing the supported mechanisms in the current flow.

## Evaluation

Browser fixtures verify hint tracking, answer/help reset before repeat recall, one optional extra pass, one-meaning support, five-then-one progression and unchanged stored learning data. Provider responses are mocked. Check learning with a delayed test on another day, distinguish supported from unsupported attempts, and human-review question ambiguity and AI verdicts before rollout. Neither a same-session score nor these software checks establish retention or AI reliability.

Verification: these browser checks passed in Edge, alongside TypeScript, focused lint and the unchanged 40-case semantic-target contract. The existing main/holdout resolver implementation and fixtures were not changed.
