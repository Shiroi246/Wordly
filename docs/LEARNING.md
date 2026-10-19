# Wordly — Practice Specification

## Purpose

Practice turns meanings the learner saved into vocabulary they can recall and use naturally, especially in IELTS Writing and Speaking.

Practice is a short, low-friction session, not a course or a rigid lesson sequence. It connects Dictionary and My Words to active retrieval and context-appropriate use.

## Core Principles

- Build Practice from exact saved meanings, not ambiguous headwords.
- Let the learner start without a long lesson immediately after saving.
- Mix saved meanings and exercise types when useful; do not require every meaning to complete every exercise type.
- A learner with one saved meaning can still practice. More saved meanings can support a richer mixed session.
- Keep sessions short. A learner with around ten saved meanings should be able to complete useful practice in a few minutes.
- Optimize learning effectiveness × willingness to continue, not the number of interactions per word.
- Correct, natural vocabulary use matters more than using the greatest number of suggested words.

## Session Entry and Selection

The learner can start a quick Practice session from My Words without manually selecting vocabulary. When meaning selection is available, **Practice selected** may start a session from the chosen meanings.

Do not make selection, a minimum vocabulary count, or a long onboarding flow a requirement to begin. Practice may use a single saved meaning; it should use a useful mix of saved meanings when the collection allows it.

## Initial Exercise Primitives

These are exercise types Practice can draw from, not a mandatory sequence. A session may combine, repeat, omit, or reorder them according to the available meanings and learning purpose.

### 1. Recall Meaning

Show the target word and ask the learner to recall its saved meaning. Do not display the definition during recall.

The learner may retrieve the meaning mentally or provide a response when the exercise calls for it. If an answer is requested, whitespace-only input is empty. Do not imply that an answer was evaluated when no evaluation exists.

### 2. Reverse Recall

Show the saved meaning or a suitable context and ask the learner to recall or type the word. This practices the connection from meaning to word form.

### 3. Fill in the Blank

Use a natural sentence or IELTS-relevant context and ask the learner to choose or type the correct vocabulary item. The exercise must target the intended saved meaning, not merely a word that shares its spelling or part of speech.

Distractors should be grammatically plausible. If multiple answers are natural and valid, refine the context, accept valid alternatives, or make the task a clearly framed best-fit nuance choice. Do not mark natural, idiomatic English wrong solely because it differs from one pre-programmed answer.

### 4. Active Use — Later / Selective

Practice may ask the learner to write an original sentence or short response using vocabulary. Active-use writing is valid, but it is a later or selective exercise and is not required for every saved meaning or session.

Future feedback may consider whether the intended meaning fits, naturalness, collocation, register, grammar, and word formation. Do not implement or imply fake AI evaluation. Minor grammar errors alone do not prove the learner misunderstood the vocabulary meaning.

## Multi-Word IELTS Application — Future / Optional

A longer-term Practice direction is using several meanings from the learner's own collection in one IELTS-style Writing or Speaking task.

For example, a task may suggest saved vocabulary such as *allocate*, *substantial*, *infrastructure*, and *mitigate*. Learners may be invited to use some of these words naturally; do not encourage forcing every suggestion into the response.

Real evaluation of multi-word use is future work. No prompt, score, or feedback should imply AI assessment unless that capability is implemented.

## English and Vietnamese Support

English remains the primary learning language and stays visible when VI is enabled. Vietnamese support may help with definitions, useful instructions, hints, context explanations, and feedback. Do not translate low-value interface chrome solely for completeness.

## Learning Evidence

Practice may gradually collect evidence such as:

- Meaning recognized
- Meaning recalled
- Word recalled from a meaning
- Correct contextual use
- Successful fill-in-the-blank
- Successful active use
- Repeated difficulty
- Collocation difficulty

Keep accumulated evidence mostly behind the scenes. Use it over time to help decide what Practice should show again; do not turn it into prominent status labels under each saved item.

A single action or short session must never prove mastery. Advanced scheduling and spaced repetition are future work, not MVP requirements.

## Completion and Feedback

Describe what the learner actually did, such as practicing meanings or trying a retrieval exercise. Do not use completion language that implies mastery or permanent learning.

Feedback should be calm and constructive. When evaluation is unavailable, do not present a response as scored, validated, or AI-reviewed. The learner should be able to finish or leave a short session without unnecessary confirmation gates or dead ends.

## Review and Reuse

Revisiting vocabulary based on accumulated learning evidence is part of the long-term loop and may be served by Practice. A dedicated Review route or primary navigation item is not required.

Delayed retrieval and adaptive review timing are future capabilities. Do not make them prerequisites for the MVP.

## MVP Scope

The MVP should validate whether IELTS learners return to practice meanings they personally saved. It should support:

- Starting a short session from saved meanings without mandatory manual selection.
- Mixing several saved meanings and short recall, reverse-recall, and fill-in-the-blank exercises.
- Practicing with a single saved meaning when that is all the learner has.
- Using mock vocabulary and exercise data where needed.
- Useful activity without an account.

Active-use writing can be selective; multi-word IELTS tasks, real AI evaluation, learner profiles, and advanced spaced repetition are not required for the initial MVP.
