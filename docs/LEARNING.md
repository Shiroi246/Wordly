# Wordly — Learning / Practice Specification

## Purpose

Wordly turns saved exact senses into vocabulary the learner can remember, transfer to new contexts, and eventually use. Practice should create useful retrieval without trying to exhaust a vocabulary item in one session.

Core loop:

**Meet → Understand → Remember → Transfer → Use → Meet Again**

The north-star learning metric is **Delayed Transfer Rate**.

## Hard Rule: Exact Sense

Learning operates on exact saved meanings, not generic headwords.

The same sense identity must remain consistent through:

**encounter → save → Understand → Practice → feedback → later review**

A task, example, or feedback item must not silently switch to another sense of the same word.

## Main Practice — short rounds (2026-11-17)

2026-11-19 research follow-up: the test-first trial adds optional meaning support with helped-attempt tracking, one bounded second recall pass including correct items, and a return to existing scheduled Practice. Evidence and untested hypotheses: `docs/PRACTICE_LEARNING_RESEARCH.md`. Scheduling and default Practice are unchanged.

2026-11-19: an explicitly requested, separately gated test-first trial now implements whole-round multiple choice, x/y feedback, then explanation/example with AI formative feedback. See `docs/PRACTICE_TEST_FIRST.md`. It is local-only pending semantic/provider evaluation; it does not replace the default flow or change review dates.

Following user approval, `/practice` now offers at most five exact saved meanings per round (one meaning is sufficient). Existing review/new/normal priority and task eligibility remain unchanged. The full saved collection remains available for real distractors; only the round's selected meanings become questions or count toward progress.

Completion is an explicit stopping point. `Practice next N meanings` starts another round only on request and excludes meanings from completed rounds during the current visit, including misses. Misses retain their learning flags for future practice. Once all meanings have been encountered, `Practice again` deliberately starts a fresh selection. Round history is in memory: exiting/reloading starts a new selection, while existing learning flags persist. No new scheduler or mastery claim is introduced. Reading Day 0 and Day 2 are unchanged.

Checks: `node scripts/practice-session-check.mjs` (including 5/5/3 rounds and bounded misses), and `scripts/practice-rounds.playwright.js` against the built app (5 then 1, no repeats, persistent outcomes, exit, empty state, mobile layout).

### Basic due-date scheduling (authorized follow-up)

Main Practice now schedules exact saved meanings after eligible retrieval: initial success in two days, subsequent due successes at 4/7/14/30-day intervals; miss/reveal in one day. Early extra practice cannot advance the interval. New or legacy meanings without dates are ready immediately. Normal rounds select ready items; when nothing is due the learner sees the next review date and can explicitly choose Extra practice. Dates persist locally, with no background notifications or mastery claims. This supersedes the short-round paragraph's earlier no-scheduler statement. See `docs/LOCAL_MVP_EXTENSION.md` for boundaries and tests.

## Day 0 — Current POC (Practice POC 1: Clean First Retrieval)

Current Reading-session flow:

**Reading → selection → Practice → Practice complete**

The mandatory Understand step is bypassed in the Reading-session flow. The Understand code is retained (not deleted or redesigned) for later evaluation. This is a POC, not a proven final learning design.

For each saved exact meaning, Day 0 schedules exactly **one retrieval question**, always **Word → Meaning**. The former alternation with Meaning → Word is removed from Day 0 (Meaning → Word remains in Day 2). Immediate feedback after each answer is unchanged. Day 2 and the main `/practice` system are unchanged.

Do not automatically schedule these on Day 0:

- **New Context Completion**
- **Sentence Use**

Their implementations may remain in the code for later experiments.

### Day 0 Feedback

After an answer, reinforce the same exact sense with:

- target word
- short exact meaning
- useful example/context

Keep feedback brief and useful. Misses are non-punitive. Do not force immediate review and do not claim mastery after Day 0.

### Day 0 Completion

Completion may list practiced meanings and note misses neutrally. The learner should be able to finish without extra gates.

**Do not redesign or polish Day 0 beyond this POC without new evidence.**

### Reading comprehension questions are separate from Day 0

Reading Questions (`docs/READING.md`) check understanding of the passage. They are not Day 0 retrieval questions on saved meanings, and they do not change the frozen Day 0 flow. A wrong answer is not evidence about a particular word.

### Practice surface vs. meaning

A saved meaning keeps its canonical lexical identity (`word`, with the exact sense id) and the form the Reading contained (`sourceWord`). Meaning tasks may use the canonical form. Any task built from the original Reading sentence uses the encountered form as one span and does not accept a canonical form that does not fit the sentence. See `docs/LOOKUP.md`.

## Understand — Unresolved

Understand is currently bypassed in the Reading-session flow (Practice POC 1); its code is retained. Its value has not been proven.

Do not expand, decorate, or add content merely to justify the stage. Future evidence may support keeping, simplifying, merging, or removing it.

## Day 2 — Current Baseline

Keep the existing Day 2 implementation for now.

The review is intended to provide evidence about:

1. delayed access to the exact sense;
2. exact-sense consistency;
3. ability to handle the same sense beyond the original Reading context;
4. difficulty;
5. learner effort/friction.

Current hands-on evidence suggests the overall difficulty is reasonable and real retrieval effort occurs.

### Known issue: Meaning → Word ambiguity

A definition or meaning cue can sometimes support several valid English words. Therefore, a wrong typed answer does not always prove that the learner forgot the target vocabulary.

Do not solve this by automatically replacing all typed retrieval with multiple choice or context completion. Those alternatives have different measurement tradeoffs and are not yet validated as better defaults.

Keep this as a known issue until stronger user evidence justifies a change.

## Experimental Task Types

### New Context Completion

Potential role: test transfer of the same exact sense in a new context.

Use only when the context can support a fair task. If many answers are natural, the item is ambiguous rather than a clean transfer measure.

Do not auto-schedule it merely because the implementation exists.

### Sentence Use

Potential role: productive/generative use after earlier retrieval and transfer.

Sentence Use is not automatically scheduled on Day 0 and is not yet required on Day 2. Keep the implementation for future experiments.

Do not imply real AI evaluation unless such evaluation is actually implemented.

## Exercise Design Principles

- One screen should have one main cognitive task.
- Retrieval should require useful effort, not trick guessing.
- Do not mark natural, idiomatic English wrong solely because it differs from one pre-programmed answer when the prompt permits multiple answers.
- Multiple choice measures recognition more than free recall; use it intentionally rather than treating it as a universal fix for ambiguity.
- Context completion is valuable only when the context supports the intended exact sense and a fair answer space.
- Different senses may eventually use different task types. Do not build an adaptive task engine until evidence requires it.

## Later Learning Hypothesis — Not an Implementation Requirement

Working model:

**Day 0:** encounter + understand exact sense + one initial retrieval

**Later:** delayed recall → context transfer → productive use → re-encounter

This progression is a hypothesis for future experiments. Do not create Day 7, a mastery engine, or an advanced scheduler solely to complete the diagram.

## Learning Evidence

Useful evidence may eventually include:

- exact-sense recognition
- delayed recall
- word recall from meaning
- new-context transfer
- productive use
- repeated difficulty
- collocation difficulty

Keep evidence mostly behind the scenes. One action or short session must never prove mastery.

## English and Vietnamese Support

English remains primary and visible. Vietnamese may support definitions, explanations, hints, feedback, and difficult instructions where it helps comprehension.

## Development Rule for Learning Changes

Before changing learning behavior:

1. State the learning problem or hypothesis.
2. Ask whether the existing prototype can test it without code.
3. Prefer a small content/manual experiment before implementation when possible.
4. Do not enable dormant exercise types just because they exist.
5. After evidence, make the smallest change that tests or fixes the identified problem.

Current priority is public-MVP readiness, not further Day 0/Day 2 optimization without new evidence.
