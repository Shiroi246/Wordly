# Wordly — Product Specification

## Product Promise

Wordly helps Vietnamese IELTS learners turn vocabulary they encounter into vocabulary they can understand, remember, transfer, and eventually use.

**Core promise:** Turn encountered vocabulary into usable vocabulary.

The learning unit is an **exact meaning / sense**, not an undifferentiated headword.

## Primary Audience

Wordly is initially designed for Vietnamese IELTS learners. English remains the primary learning language; Vietnamese is support where it improves understanding.

## Core Learning Loop

**Meet → Understand → Remember → Transfer → Use → Meet Again**

Do not try to exhaust a vocabulary item in the session where it is first encountered. Learning should develop across encounters and delays.

The north-star learning metric is **Delayed Transfer Rate**: whether a learner can access the learned exact sense after a delay and handle that same sense beyond the original encounter.

## Entry Paths

Wordly has two valid entry paths. Neither replaces the other.

### Reading-first

Reading → learner inspects a word → contextual exact sense → optional save → learning/review flow

- Do not pre-highlight unknown words as if Wordly knows what the learner does not know.
- The learner chooses which words to inspect and which exact meanings to save.
- The contextual sense is primary in Reading. How a click becomes a learning target (single word vs. larger lexical unit), and how that target flows through Save, My Words, Practice and Vietnamese support, is specified in `docs/LOOKUP.md`.
- When the contextual sense is not established, the learner chooses among the real senses of the resolved target and may save the chosen one. Dictionary remains the place to explore meanings beyond that target.
- Reading may finish with zero saved meanings.
- With one or more saved meanings, the learner may continue into the learning flow.

**Reading Questions direction (V1 experiment implemented on one passage).** The intended Reading flow is `Read → Check understanding → Questions → Review evidence → Vocabulary lookup → Practice`. A wrong or uncertain answer shows where comprehension may have broken down; it does not prove the learner does not know a particular word, and Wordly must not automatically diagnose vocabulary from it. `Review in reading` / `See it in the reading` returns the learner to the evidence paragraph (no exact answer sentence is highlighted), where the existing lookup applies. For a passage with questions the end-of-passage action is `Check your understanding`; there is no skip or finish-without-questions button, and learner-facing reading-time estimates are not shown. Details, question design and content authoring rules are in `docs/READING.md`. The Day 0 baseline below stays frozen; Reading Questions hand off to it unchanged.

### Dictionary-first

Search → Dictionary → inspect exact senses → intentionally save a sense → My Words → Practice/review

Dictionary remains the place to explore meanings beyond a Reading context. Searching or viewing a word must never save it automatically.

## Exact-Sense Consistency — Hard Rule

A saved item is:

**word + part of speech + exact meaning/sense**

The same sense identity must remain consistent through:

**Reading / Dictionary → saved item → Understand → Practice → feedback → later review**

Do not silently substitute another sense of the same headword.

Example: in “Heavy traffic contributes to air pollution,” `contribute` means **help cause something to happen**, not the donation sense.

## Primary Product Areas

1. **Reading** — Encounter vocabulary in meaningful IELTS-relevant content and choose what to inspect/save.
2. **Dictionary** — Search and explore a word's senses and intentionally save exact meanings.
3. **My Words** — The learner's vocabulary memory of explicitly saved senses.
4. **Practice / Review** — Short retrieval and later-review experiences built from saved exact senses.

A separate Review navigation item is not required merely because delayed review exists.

## Current Learning Baseline

### Day 0 — Frozen for now

Current flow:

**Reading → Understand → Practice → Practice complete**

Each saved exact meaning receives at most **one retrieval question** on Day 0. The current mix is Word → Meaning and Meaning → Word.

New Context Completion and Sentence Use exist as experimental implementations but are **not automatically scheduled on Day 0**.

Do not redesign or polish Day 0 without new evidence.

### Day 2 — Keep current implementation

The existing Day 2 review is currently good enough to keep while more evidence is collected.

Known issue: Meaning → Word can be ambiguous when several English words reasonably fit the cue. Record this as a product issue; do not redesign the whole review system without stronger evidence.

New Context Completion may later test transfer for suitable senses, but it is not an automatic replacement for Meaning → Word. Sentence Use remains later/selective.

## Understand

Understand is still an unproven stage. Do not expand or polish it simply to justify its existence. Later evidence may support keeping, simplifying, merging, or removing it.

## My Words

My Words is vocabulary memory, not merely a list of headwords.

- Preserve exact saved senses.
- Make the saved headword a direct route back to Dictionary.
- Keep sense information clear enough to distinguish meanings under the same headword.
- Familiar checkbox/tick selection may support bulk actions.
- A simple star may mark newly saved items, but avoid complex status icon systems.
- Keep detailed learning evidence mostly behind the scenes.

Do not build a complex mastery/state engine before evidence requires it.

## Dictionary

Dictionary supports exploration without forcing Practice.

- Show distinct senses rather than collapsing a headword into one generic meaning.
- Order meanings by usefulness/commonness when reliable data supports it.
- Do not use “Common meaning” / “Less common meaning” as learner-facing headings.
- Academic/IELTS tags may be interactive when they have useful behavior.
- Word family is secondary/reference information and does not auto-save.
- Saving is always intentional and sense-specific.

## Language Support (EN / VI)

EN / VI provides learning support, not a full interface translation.

- English remains visible and primary.
- Vietnamese may support definitions, explanations, feedback, hints, and difficult instructions.
- The current preference may persist across client-side routes within the session and reset after a full reload.
- Do not make durable language-preference infrastructure an MVP requirement unless the product decision changes.

## Evidence and Product Decisions

Prefer observed behavior over feature intuition.

- Do not implement a feature merely because it sounds educationally useful.
- Do not interpret one answer or one session as mastery.
- Do not redesign a working learning stage without evidence of a problem.
- Experimental task types may remain implemented without being automatically scheduled.
- Different senses may eventually benefit from different task types; this is a hypothesis, not a current engine requirement.

## Public MVP Direction

The current learning mechanics are good enough to stop broad iteration for now. The next product phase is making the smallest coherent Wordly that a real learner can use independently.

Prioritize in this order:

1. **Core correctness** — exact-sense consistency, reliable saving/loading, and correct sense use across Reading, Dictionary, My Words, Practice, and review.
2. **Complete user journey** — a new learner can arrive, understand the product, start from Reading or Dictionary, save meanings, practice, return, and review without developer guidance.
3. **Persistence / real-user readiness** — determine the smallest storage/account requirements from actual needs; do not automatically build auth/backend.
4. **Content readiness** — enough IELTS-relevant Reading content and reliable contextual sense mapping for a useful first release; do not build a giant library first. Future Reading content is grounded in reputable real sources and independently written for Wordly, with provenance preserved (see `docs/READING.md`). The first source-grounded POC passage is not production content, and the current production passage is not replaced by it yet.
5. **Basic public UX** — fix blockers, dead ends, confusing empty/error/loading states, exposed prototype controls, and major mobile issues. Avoid broad visual redesign.
6. **Deployment/reliability** — production build, environment/API behavior, error handling, performance, and basic mobile verification when approaching release.

Classify future work as **BLOCKER**, **MVP**, or **LATER**. Build only what the current release needs.

## Not Current Requirements

Do not make these requirements without new evidence or an explicit task:

- Day 7 system
- advanced spaced-repetition scheduler
- adaptive task-selection engine
- mastery algorithm
- corpus/authentic-context infrastructure
- AI-generated exercise pipeline
- automated Firecrawl (or any automated) content-authoring pipeline; Firecrawl is an internal authoring tool, not a learner-facing dependency
- learner-facing difficulty labels for Reading content (not calibrated yet)
- mandatory Sentence Use
- sophisticated learning-state visuals
- streaks or gamification
- large Understand redesign
- broad UI refactor

## Development Principle

**Test before code when the existing prototype can test the hypothesis.**

Product/content reasoning does not require a code change. Keep implementation scoped to decisions that have already earned the need for code.

## Documentation Authority

- `SOURCE_OF_TRUTH.md` is the concise CURRENT-state handoff and is read first; it summarizes and links, it does not replace the documents below.

- `PRODUCT.md` is authoritative for product intent, current baseline, MVP priorities, and current versus future scope.
- `DICTIONARY.md`, `MY_WORDS.md`, `LEARNING.md`, `LOOKUP.md`, and `READING.md` are authoritative for feature-specific behavior within this scope.
- `DESIGN.md` is authoritative for visual and interaction principles only; it must not silently introduce product requirements.
- When documents conflict, PRODUCT governs scope; feature docs govern behavior within that scope; DESIGN governs presentation and interaction.
