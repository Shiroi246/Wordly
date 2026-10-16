# Wordly — Learning Specification

## Purpose

Learning operates mainly on meanings the user saved to My Words.

The system should develop active vocabulary, not just recognition.

---

## Core Learning Loop

Learn
→ Explain
→ Use
→ Review

Writing is not part of V1.

---

## Flashcards

Flashcards introduce or review saved meanings.

A flashcard must distinguish:

- word
- part of speech
- specific meaning

Do not test an ambiguous word without specifying which sense is being learned.

---

## Explain

The learner explains the meaning in their own words.

Example:

Word:
reluctant · adjective

Prompt:

Explain this meaning in your own words.

AI should evaluate conceptual understanding.

Grammar mistakes in the explanation must not automatically mean the learner misunderstood the vocabulary.

---

## Use

Ask the learner to provide their own example.

AI may later evaluate:

- meaning
- correct usage
- naturalness
- collocation
- grammar

These should be treated as related but separate dimensions.

---

## Feedback Philosophy

Do not use harsh or judgmental wording.

Avoid:

- "Your vocabulary is weak."
- "This is a bad word."
- "This sentence is poor."

Prefer:

- explanation
- options
- suggestions
- differences in meaning
- opportunities to try again

AI should support learner decisions.

---

## Review

Words the learner struggles to explain or use should return more often.

Words used successfully can appear less often.

A full spaced-repetition algorithm is not required for the first prototype.

---

## Future

Writing may later become a separate Wordly module.

It must not be required after a vocabulary session.

Vocabulary discovered through future Writing features should only enter My Words after explicit user approval.  