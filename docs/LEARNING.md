# Wordly — Learning Specification

## Core Model

Wordly's learning direction is to help learners understand and actively use saved meanings, then return to them over time:

Meaning understanding
→ context/collocation
→ explain in the learner's own words
→ use
→ later review

This is a conceptual progression, not a mandatory five-screen flow. Different exercises may combine or reorder support when doing so improves learning. Learners work with saved meanings, not ambiguous headwords.

Review and reuse are part of the long-term learning loop. A dedicated Review route or primary navigation item is not required for MVP. Writing explanations and original example sentences are valid and expected parts of Learn/Use. A dedicated Writing product area, large writing workflow, and advanced AI writing assistant are deferred, not required for MVP.

---

## Learn Experience

Learn works with meanings the learner explicitly saved. The learner may start with only one saved meaning; do not impose a minimum saved-word count.

- **Atmosphere:** An exploratory, quiet learning environment; Learn is not an exam or high-stakes quiz.

### Optional support pattern: Meaning and context

Meaning and context may be presented together when that helps create an initial mental anchor.

- **Possible presentation:** Combine the headword, pronunciation (when available), selected dictionary meaning, and a clear contextual example when that is useful; do not force them onto separate screens.
- **Alternative teaching support:** When learners request clarification, a natural prompt may be:
  > **"Not clear yet?"**  
  > *(Do NOT use system-sounding phrases like "Help me understand".)*
- **Possible clarification angles:** Simpler English, a concrete everyday situation, Vietnamese support when enabled, a comparison to a familiar concept, or a useful collocation.
- **Definition stability:** Alternative explanations supplement the selected dictionary meaning; they do not overwrite it.

---

### Optional exercise idea: Recall

Recall can invite immediate retrieval without showing the definition.

- **Possible mechanism:** Hide the definition while asking what the meaning is.
- **Prompt:**
  ```text
  substantial
  What does it mean?
  [ input field ]
  "I don't remember"
  ```
- **Language Flexibility:** The learner may explain the meaning in their own words in English, or in Vietnamese when the objective is conceptual comprehension rather than English writing.
- **Input Validation:** When a response is requested, whitespace-only input is empty and cannot be submitted as an attempt.
- **Evaluation:** If evaluation is not implemented, do not imply that a response was evaluated. Conceptual feedback should not require artificial exact-match phrasing.

---

### Optional exercise idea: Rebuild

Rebuild can prompt reverse retrieval from concept to English form.

- **Mechanism:** The definition or context is shown; the target word is withheld.
- **Prompt:**
  ```text
  Large in amount, value, or importance.
  What word was this?
  [ input field ]
  ```
- **Active Retrieval:** This requires active memory reconstruction, not passive copy-typing. If the learner struggles, subtle letter cues or partial spelling hints may assist without trivializing the retrieval.

---

### Optional exercise idea: Use

Use may invite the learner to generate an original sentence showing the selected meaning in context.

- **Prompt:**
  ```text
  Use "substantial" in a sentence.
  [ input field ]
  "I need an example"
  ```
- **Assisted Paths:** If the learner selects "I need an example", provide a fresh contextual model and encourage an original attempt.
- **Possible feedback dimensions:** When feedback is available, it may consider:
  1. Meaning comprehension
  2. Vocabulary fit and register
  3. Naturalness
  4. Collocation
  5. Grammar and morphological form
- **Separating Vocabulary from Grammar:** Minor grammatical errors (e.g., third-person singular or preposition slip) must not be treated as proof that the learner misunderstood the vocabulary sense.

---

## Learn Friction & Interaction Rules

Every interaction must directly advance learning or navigation:

- **No Reading Confirmations:** Never require clicking an *"I understand"* button merely to acknowledge that text was displayed.
- **No Dead-End Intermediates:** Never show a blank screen stating *"Response recorded"* or requiring an unnecessary click to proceed.
- **Progress:** If progress is shown, use one coherent indicator suited to the activity. Do not imply a fixed number of screens or duplicate progress labels.
- **Learner Language:** Use natural, human headings:
  - `Meaning` (never `FIXED DICTIONARY MEANING`)
  - `Another way to think about it` (never `ADDITIONAL EXPLANATION`)
  - `What does it mean?`
  - `Use it`
- **Exit Session Control:**
  - Keep exit messaging neutral by default; wording may adapt to context.
  - Avoid making an exit control permanently alarming or destructive in appearance.

---

## Returning to Learn — Future / Optional

The product should allow learners to return to saved meanings rather than treating a first session as permanent completion. Specific state labels and hub organization are not required for MVP.

- **Possible meaning states:**
  - `NEW`: The learner has never initiated Learn for this saved meaning.
  - `LEARNING`: The learner has completed or started an initial Learn session.
- **Possible hub organization:**
  - **Ready to learn:** Senses marked `NEW`.
  - **In progress:** Senses marked `LEARNING`.
- **Revisit:** A future interface may make it easy to revisit meanings. Do not force the learner into Practice or Review after one introductory session.

---

## Session Completion Philosophy

Distinguish finishing a short session from mastering a meaning:

- **Completion language:** Describe progress or practice accurately. Do not imply permanent mastery; exact wording may adapt to the interaction.
- **Objective summary:** For example:
  - *"You explained the meaning and tried using it yourself."*
  - *"You worked through this meaning with support."*
- **Future state models:** A short introductory session must not by itself imply that a meaning is permanently mastered.

---

## One-Word Edge Case

Learning must not be blocked by an arbitrary minimum number of saved meanings:

- **1–2 meanings saved:** Allow a short, useful session. Afterward, Wordly may suggest adding meanings or exploring related vocabulary without requiring it.
- Larger batches, queue selection, or folder-based sessions are future options, not MVP requirements.

## Practice — Future / Optional

Practice may later build evidence across saved meanings, strengthen recall, distinguish nuances, and support natural use. It is not a separate top-level navigation requirement.

- **Possible exercise types:**
  1. **Meaning / Recall**
  2. **Explain**
  3. **Context**
  4. **Collocation / Natural Use**
  5. **Independent Use**
  6. **Compare** *(when relevant)*
- Phase order, interleaving, and coverage are open design choices, not MVP requirements.

## Context Quality — Future Exercise Guidance

If contextual exercises are introduced, provide enough context to clarify the intended meaning:

- Distractors must be grammatically plausible so that part of speech alone cannot reveal the answer.
- If multiple choices could be considered valid in everyday English:
  1. First refine the sentence context to clarify the precise nuance.
  2. If multiple choices remain valid, accept multiple answers or frame the exercise as a best-fit nuance challenge.
- **Rule:** Never mark natural, idiomatic English wrong merely because it did not match a pre-programmed single answer.

---

## Compare — Future / Optional

Comparison may be useful as an optional advanced activity:

- Introduced when:
  - Two saved meanings share overlapping semantic territory (e.g., *substantial* vs. *significant*, *particular* vs. *specific*).
  - The learner previously confused the two terms in Practice or Review.
  - Dictionary relationships suggest an instructive contrast.
  - The learner explicitly chooses to contrast them.
- Compare appears later in practice, never during initial exposure.

---

## Review — Future / Optional

Review and reuse are part of the long-term learning loop. A dedicated `/review` route or primary navigation item is not required for the current MVP.

- **Delayed Retrieval:** Review tests whether knowledge has survived after time has passed. It is never an immediate re-run of Learn.
- **Review Queues:**
  - **Due now:** Items whose scheduled retention interval has elapsed.
  - **Coming up:** Items scheduled for future retrieval.
  - **Recently reviewed:** Senses successfully retrieved recently.
  - **Caught up:** When no items are due, display a calm state: *"You're caught up."*
- **Cue Reduction Progression:** Across successive reviews, scaffolding is progressively stripped:
  1. *Early Review:* Retrieve meaning without definition prompts.
  2. *Intermediate Review:* Apply the word correctly in a novel sentence context.
  3. *Advanced Review:* Independent sentence production without prompts.
  4. *Mastery Review:* Discriminate subtle register and nuance differences from near-synonyms.

---

## Spacing & Adaptive Scheduling — Future / Optional

If spaced review is developed later, avoid assuming that one fixed interval schedule fits every learner.

- Each saved meaning maintains an independent `nextReviewAt` timestamp.
- **Adaptive Signals:**
  - Success or difficulty during previous delayed retrievals
  - Aggregate evidence strength across all modes
  - Number of consecutive successful delayed recalls
  - Linguistic complexity and error history
  - Elapsed duration since last exposure
- Senses that encounter difficulty return sooner; senses demonstrated reliably are scheduled further out.

---

## Internal Learning State & Status — Future / Optional

Detailed learning metrics and state labels are not required for MVP. If introduced later, keep internal evidence separate from clean, restrained user-facing presentation.

- **User-Facing Conceptual Statuses:**
  - `NEW`: Saved, but Learn has not yet been initiated.
  - `LEARNING`: Initial learning began; currently building evidence.
  - `STRONG`: Reliable evidence of accurate recall and natural usage across sessions.
  - `MASTERED`: Confirmed retention demonstrated across repeated delayed retrievals over time.
  - `NEEDS_REVIEW`: Retention interval has elapsed or retrieval difficulty occurred.
- *Note:* `PRACTICING` is maintained as an internal activity metric rather than a separate user-facing status label.
- **Mastery Rule:** A word can never achieve `MASTERED` during or immediately following its initial learning session.

---

## AI and Deterministic Work — Future / Optional

Future architecture may use deterministic systems for:
  - Storing and updating saved meanings and folders
  - Navigation, route transitions, and UI state
  - Review queue computation and `nextReviewAt` scheduling
  - Scoring, accuracy calculation, and progress tracking
  - Question template selection and distractor shuffling
AI may eventually help with:
  - Generating alternative teaching analogies and simplified explanations
  - Evaluating free-form explanations in the learner's own words
  - Evaluating original sentences across multiple linguistic criteria
  - Nuanced contrast of near-synonyms
  - Context question generation and answer plausibility validation
  - Synthesizing long-term learner profiles

---

## Learner Profile — Future / Optional

Personalization may eventually use accumulated signals across activities:

- **Signal Weighting:**
  - *Search queries:* Weak signal of interest.
  - *Saving a specific meaning:* Strong signal of learning intent.
  - *Recall, independent production, and delayed retrieval:* Strongest evidence of retention and mastery.
- Such signals may inform vocabulary suggestions, review timing, and difficulty pacing. These systems are not required before the core learning loop is validated.

---

## Feedback Tone

- Always calm, encouraging, and constructive.
- **Never use judgmental or discouraging labels** (avoid phrases such as *"poor sentence"*, *"bad vocabulary"*, or *"incorrect learner"*).
- Feedback may consider whether the intended meaning is understood, usage, naturalness, collocations, and grammar.
- When feedback is available, explain what worked and what could improve; offer an alternative as an option and preserve learner agency.
- Do not treat a minor grammar issue as proof that the vocabulary meaning was misunderstood. Do not imply that one answer permanently determines mastery.
- Actual AI evaluation is not required to validate the MVP core loop. Mock examples or guidance must not be presented as evaluated feedback.