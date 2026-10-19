# Wordly — Product Specification

## Product

Wordly helps IELTS learners turn vocabulary they encounter or explore into vocabulary they can remember and use naturally in IELTS Writing and Speaking.

The goal is not simply to recognize more words. Wordly encourages active vocabulary growth while prioritizing correct meaning, natural usage, collocation, register, and context. Using more vocabulary is valuable only when it fits naturally.

## Primary Audience

Wordly is primarily designed for IELTS learners. Product decisions should support vocabulary development for IELTS Writing and Speaking without reducing learning to memorizing translations, maximizing word counts, or forcing vocabulary into responses.

## Core Product Loop

Discover
→ understand a specific meaning
→ save that meaning
→ collect it in My Words
→ practice it through short exercises
→ use it in IELTS-like contexts
→ revisit it based on learning evidence

Do not force a long lesson immediately after saving a word. Dictionary, My Words, and Practice form one connected system.

## Primary Product Areas

1. **Dictionary** — Search and explore vocabulary, understand exact meanings in context, and intentionally save a specific meaning.
2. **My Words** — The learner's personal bank of saved meanings.
3. **Practice** — Short vocabulary retrieval and usage sessions built from saved meanings. Practice is not a course or a rigid lesson sequence.

A dedicated Review route is not required. Longer-term review and reuse are part of the learning loop and may be integrated into Practice.

## Dictionary-First, Meaning-Level Model

Dictionary remains the entry point for looking up and exploring words. A learner may inspect multiple meanings without starting Practice. Saving is always an explicit choice and applies to one specific meaning:

**word + part of speech + exact meaning/sense**

Never automatically save a searched or displayed word, and never treat all meanings of the same headword as interchangeable. Dictionary feeds My Words and Practice. Preserve the approved Dictionary behavior and UI; this product direction does not require a Dictionary redesign.

## My Words

My Words is the learner's personal vocabulary bank of explicitly saved meanings. Saved items retain their sense identity. The library should support quick Practice without requiring manual selection; selecting meanings and choosing **Practice selected** are useful capabilities as selection tools become available.

Over time, My Words may support searching saved vocabulary, selecting meanings for practice, useful topic/difficulty relationships, and lightweight organization where it helps. Do not make complex organization or status labels a prerequisite for a useful library. If bulk selection is offered, use familiar checkboxes/tick selection.

## Practice

Practice replaces the old Learn mental model. It is a short, low-friction vocabulary retrieval and usage session, not a course or mandatory sequence. Sessions should mix several saved meanings and exercise types when available; no meaning must complete every exercise type.

Initial exercise primitives are:

- **Recall meaning:** Show the word and ask the learner to recall its saved meaning without displaying the definition first.
- **Reverse recall:** Show a saved meaning or context and ask the learner to recall or type the word.
- **Fill in the blank:** Use a natural or IELTS-relevant context and target the intended saved meaning.
- **Active use — later/selective:** Invite an original sentence or short response when suitable; it is not required for every word or session.

A learner may practice with one saved meaning. More saved meanings can support a richer mixed session. A useful session should take only a few minutes for a small collection, such as ten meanings, and should not maximize interactions per word.

## IELTS Vocabulary Exploration — Future / Optional

Longer-term exploration may connect:

**Topic → Difficulty → Vocabulary**

Topic and difficulty are separate dimensions. For example, Environment can include Foundation, Intermediate, and Advanced vocabulary, as can Education, Technology, and Urban Development. Do not require learners to complete Foundation before accessing higher levels.

Difficulty should reflect more than rarity or word length. It may consider meaning complexity, usage difficulty, collocation, register, precision, and how difficult it is to use a word naturally in IELTS. CEFR may be supporting metadata later, but should not be the primary user-facing structure.

Explore should connect to the same Dictionary meanings and My Words system, not to a disconnected word-list system. Whether Explore becomes a separate navigation item is an open question; this direction does not add a new primary navigation requirement.

## Learning Evidence and Personalization

Wordly may gradually collect evidence such as meaning recognition, meaning recall, word recall from a meaning, successful contextual use, fill-in-the-blank performance, active use, repeated difficulty, and collocation difficulty.

Keep learning evidence mostly behind the scenes rather than displaying prominent mastery or status labels under each saved item. A single action must never prove mastery. Accumulated evidence may later help decide what Practice should show again.

Advanced scheduling and spaced repetition are future work, not MVP requirements. Any future personalization should rely on accumulated evidence and avoid interpreting one search, save, or answer as proof of proficiency or interest.

## Language Support (EN / VI)

EN / VI provides bilingual learning support, not a full interface translation.

- English remains visible and is the primary learning language.
- Vietnamese support may appear where it helps learning: definitions, useful instructions, hints, context explanation, and feedback.
- Do not translate low-value interface chrome solely for completeness.
- VI persists across client-side navigation during the current session and resets to EN on a full browser reload.
- Do not durably persist the language preference.

## Guests and MVP Infrastructure

Learners should receive useful value before login is required. No account is required for the MVP. Mock dictionary and exercise data are acceptable while validating the core product loop; production dictionary APIs, authentication, database infrastructure, and real AI evaluation are not prerequisites.

## MVP Validation

The immediate MVP should validate that IELTS learners want to return and practice vocabulary they personally saved:

1. Discover or search vocabulary.
2. Inspect meanings and save an exact meaning.
3. See the saved meaning in My Words.
4. Start Practice without manually selecting words.
5. Practice mixes several saved meanings through short recall, reverse-recall, and fill-in-the-blank exercises.
6. Practice remains useful with only one saved meaning, while larger collections allow richer sessions.
7. No account is required; mock data is acceptable.
8. Do not present simulated feedback as real AI evaluation.

Active-use writing, multi-word IELTS tasks, evidence-driven scheduling, and topic/difficulty exploration are future or selective directions unless separately included in an MVP milestone. Writing vocabulary explanations and example sentences can be used when they directly support Practice; a large writing workflow or advanced AI writing assistant is not required.

## Product Principles

- **Natural active vocabulary:** Support correct and natural use, not vocabulary count for its own sake.
- **Meaning before use:** Preserve sense-level understanding and context.
- **Learner choice:** Learners choose what to save and can explore without entering a long session.
- **Low friction:** Optimize learning effectiveness × willingness to continue; do not maximize interactions per word.
- **Evidence over assumptions:** Build understanding of learning from accumulated evidence; never infer mastery from a single action.
- **Calm and purposeful:** Keep interactions lightweight and avoid features without a clear learning purpose.

## Documentation Authority

- `PRODUCT.md` is authoritative for product intent, MVP priorities, and current versus future scope.
- `DICTIONARY.md`, `MY_WORDS.md`, and `LEARNING.md` are authoritative for feature-specific behavior within this scope.
- `DESIGN.md` is authoritative for visual and interaction principles only; it must not silently introduce product requirements.
- When documents conflict, PRODUCT governs scope; feature docs govern behavior within that scope; DESIGN governs presentation and interaction.
