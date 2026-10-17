# Wordly — Learning Specification

## Core Model

Wordly separates three distinct, interconnected learning activities:

1. **LEARN**  
   *Purpose:* Acquire and understand a newly saved meaning.
2. **PRACTICE**  
   *Purpose:* Build evidence that the learner can recognize, recall, understand, and naturally use saved meanings.
3. **REVIEW**  
   *Purpose:* Return to vocabulary after time has passed to test retention through delayed retrieval and schedule future reviews.

These are progressive, connected stages, not isolated or competing features.

**Core Principle:**
> **Learn teaches. Practice builds evidence. Review tests retention.**

**Product Structure:**
- **Learn (`/learn`)** and **Review (`/review`)** are primary product areas and dedicated navigation links.
- **Practice** is an internal activity mode that builds evidence across saved meanings; it is NOT a separate top-level navigation item.
- **Writing** is strictly NOT part of V1.

---

## Learn Experience

Learn is designed for newly saved vocabulary meanings or meanings that have not yet been learned.

- **Atmosphere:** An exploratory, quiet learning environment; Learn is never an exam or high-stakes quiz.
- **Four-Stage Sequence:**
  1. **UNDERSTAND**
  2. **RECALL**
  3. **REBUILD**
  4. **USE**

---

### 1. Understand

Understand creates the initial mental anchor by presenting the core meaning in context on a single unified screen.

- **Unified Presentation:** Combines:
  - Headword
  - Pronunciation audio button (when available)
  - Fixed dictionary definition
  - One clear, contextual example sentence
- **No Fragmented Screens:** Do NOT force the definition and the example context onto separate screens when both serve the same initial teaching goal.
- **Alternative Teaching Prompt:** If the learner needs additional clarification, provide a natural prompt:
  > **"Not clear yet?"**  
  > *(Do NOT use system-sounding phrases like "Help me understand".)*
- **Adaptive Clarifications:** When requested, provide the single most suitable teaching angle:
  - Simpler English explanation
  - Concrete, real-world everyday situation
  - Vietnamese explanation (when VI support is active)
  - Nuanced comparison to a familiar concept
  - Common, natural collocation
- **Definition Stability:** The core dictionary definition remains the stable benchmark. Alternative explanations supplement understanding without modifying or overwriting the original sense.

---

### 2. Recall

Recall tests immediate memory retrieval without visual prompting.

- **Mechanism:** The definition is hidden from view.
- **Prompt:**
  ```text
  substantial
  What does it mean?
  [ input field ]
  "I don't remember"
  ```
- **Language Flexibility:** The learner may explain the meaning in their own words in English, or in Vietnamese when the objective is conceptual comprehension rather than English writing.
- **Input Validation:** Whitespace-only input is treated as empty and cannot be submitted as an attempt.
- **AI Evaluation:** Conceptual understanding is evaluated without requiring artificial exact-match phrasing. Do not fake AI evaluation.

---

### 3. Rebuild

Rebuild tests reverse retrieval from concept to English form.

- **Mechanism:** The definition or context is shown; the target word is withheld.
- **Prompt:**
  ```text
  Large in amount, value, or importance.
  What word was this?
  [ input field ]
  ```
- **Active Retrieval:** This requires active memory reconstruction, not passive copy-typing. If the learner struggles, subtle letter cues or partial spelling hints may assist without trivializing the retrieval.

---

### 4. Use

Use challenges the learner to generate an original sentence demonstrating natural application.

- **Prompt:**
  ```text
  Use "substantial" in a sentence.
  [ input field ]
  "I need an example"
  ```
- **Assisted Paths:** If the learner selects "I need an example", provide a fresh contextual model and encourage an original attempt.
- **Multi-Dimensional Evaluation:** Evaluation assesses distinct dimensions:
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
- **Single Progress Indicator:** Use one clear, unified progress indicator (e.g., `Word 1 of 3 · Understand`). Never duplicate progress with redundant secondary labels like `STEP 1 OF 4 · UNDERSTAND`.
- **Learner Language:** Use natural, human headings:
  - `Meaning` (never `FIXED DICTIONARY MEANING`)
  - `Another way to think about it` (never `ADDITIONAL EXPLANATION`)
  - `What does it mean?`
  - `Use it`
- **Exit Session Control:**
  - Default: Quiet, neutral text button.
  - Hover / Focus: Subtle, restrained red/destructive styling.
  - Never make the Exit button permanently red.

---

## Learn Again & Revisit

Wordly supports iterative learning rather than single-pass completion:

- **Word State in Learn:**
  - `NEW`: The learner has never initiated Learn for this saved meaning.
  - `LEARNING`: The learner has completed or started an initial Learn session.
- **Learn Hub Organization:**
  - **Ready to learn:** Senses marked `NEW`.
  - **In progress:** Senses marked `LEARNING`.
- **Revisit:** Senses in progress prominently support **"Revisit"**. A learner is never forced into Practice or Review simply because they completed one initial Learn pass.

---

## Session Completion Philosophy

Wordly strictly distinguishes completing session screens from mastering vocabulary:

- **Neutral Terminology:** The end of a session displays:
  > **"Session finished"**  
  > *(Never display "Learning complete" or imply full mastery.)*
- **Objective Summary:** Summarize what occurred accurately:
  - *"You explained the meaning and tried using it yourself."*
  - *"You worked through this meaning with support."*
- **Status Progression:** The saved meaning moves from `NEW` to `LEARNING`. It does not become `STRONG` or `MASTERED` from an introductory session.

---

## One-Word Edge Case

Learning must never be blocked by an arbitrary word count:

- **1 Word Saved:** Provide a short, focused single-word learning flow. Upon completion, optionally suggest exploring related vocabulary without forcing saves.
- **2–4 Words Saved:** Provide a focused mini-session.
- **5+ Words Saved:** Assemble a balanced session drawn from the learner's queue or active folder.

---

## Practice

Practice is an internal evidence-building mode designed to strengthen recall, distinguish nuances, and verify natural usage across saved vocabulary.

- **Pedagogical Phases:**
  1. **Meaning / Recall**
  2. **Explain**
  3. **Context**
  4. **Collocation / Natural Use**
  5. **Independent Use**
  6. **Compare** *(when relevant)*
- **Phase Interleaving:** Multiple saved words may be interleaved within the same phase. Sessions do not randomly scramble question types into a confusing mix.
- **Selective Coverage:** Not every word must appear in every phase during every session; Practice adapts dynamically based on accumulated evidence.

---

## Context Quality in Practice

Context questions must provide sufficient linguistic context to clarify the intended meaning:

- Distractors must be grammatically plausible so that part of speech alone cannot reveal the answer.
- If multiple choices could be considered valid in everyday English:
  1. First refine the sentence context to clarify the precise nuance.
  2. If multiple choices remain valid, accept multiple answers or frame the exercise as a best-fit nuance challenge.
- **Rule:** Never mark natural, idiomatic English wrong merely because it did not match a pre-programmed single answer.

---

## Compare

Compare is an advanced activity introduced selectively:

- Introduced when:
  - Two saved meanings share overlapping semantic territory (e.g., *substantial* vs. *significant*, *particular* vs. *specific*).
  - The learner previously confused the two terms in Practice or Review.
  - Dictionary relationships suggest an instructive contrast.
  - The learner explicitly chooses to contrast them.
- Compare appears later in practice, never during initial exposure.

---

## Review

Review is a dedicated primary product area (`/review`) dedicated to delayed retrieval over time.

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

## Spacing & Adaptive Scheduling

Wordly rejects rigid, one-size-fits-all intervals (e.g., strict 1 → 3 → 7 → 14 → 30 day formulas).

- Each saved meaning maintains an independent `nextReviewAt` timestamp.
- **Adaptive Signals:**
  - Success or difficulty during previous delayed retrievals
  - Aggregate evidence strength across all modes
  - Number of consecutive successful delayed recalls
  - Linguistic complexity and error history
  - Elapsed duration since last exposure
- Senses that encounter difficulty return sooner; senses demonstrated reliably are scheduled further out.

---

## Internal Learning State & Status

Detailed learning metrics are tracked internally, while user-facing states remain clean and simple.

- **User-Facing Conceptual Statuses:**
  - `NEW`: Saved, but Learn has not yet been initiated.
  - `LEARNING`: Initial learning began; currently building evidence.
  - `STRONG`: Reliable evidence of accurate recall and natural usage across sessions.
  - `MASTERED`: Confirmed retention demonstrated across repeated delayed retrievals over time.
  - `NEEDS_REVIEW`: Retention interval has elapsed or retrieval difficulty occurred.
- *Note:* `PRACTICING` is maintained as an internal activity metric rather than a separate user-facing status label.
- **Mastery Rule:** A word can never achieve `MASTERED` during or immediately following its initial learning session.

---

## AI vs. Deterministic Architecture

- **Deterministic Systems Handle:**
  - Storing and updating saved meanings and folders
  - Navigation, route transitions, and UI state
  - Review queue computation and `nextReviewAt` scheduling
  - Scoring, accuracy calculation, and progress tracking
  - Question template selection and distractor shuffling
- **AI Systems Handle:**
  - Generating alternative teaching analogies and simplified explanations
  - Evaluating free-form explanations in the learner's own words
  - Evaluating original sentences across multiple linguistic criteria
  - Nuanced contrast of near-synonyms
  - Context question generation and answer plausibility validation
  - Synthesizing long-term learner profiles

---

## Learner Profile

The learner profile synthesizes evidence across activities to personalize future learning:

- **Signal Weighting:**
  - *Search queries:* Weak signal of interest.
  - *Saving a specific meaning:* Strong signal of learning intent.
  - *Recall, independent production, and delayed retrieval:* Strongest evidence of retention and mastery.
- Insights inform vocabulary suggestions, review timing, and difficulty pacing.

---

## Feedback Tone

- Always calm, encouraging, and constructive.
- **Never use judgmental or discouraging labels** (avoid phrases such as *"poor sentence"*, *"bad vocabulary"*, or *"incorrect learner"*).
- State what was understood correctly, pinpoint the exact linguistic mismatch, and provide clear paths to retry.