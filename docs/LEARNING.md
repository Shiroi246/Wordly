# Wordly — Learning Specification

## Core Model

Wordly separates three distinct, interconnected learning activities:

1. **LEARN**  
   *Purpose:* Acquire and understand a newly saved meaning.
2. **PRACTICE**  
   *Purpose:* Build evidence that the learner can recognize, recall, understand, and use saved meanings.
3. **REVIEW**  
   *Purpose:* Test retention after time has passed and schedule future retrieval.

These are progressive stages, not isolated features.

**Core Principle:**
> **Learn teaches. Practice builds evidence. Review tests retention.**

---

## Learn

Learn is designed for saved meanings that are new or have not yet been learned.

- Do not make Learn feel like an exam.
- **Typical Flow:**
  1. See the meaning
  2. Understand it in context
  3. Explain it in the learner's own words
  4. Try using it
  5. Receive useful feedback
- The exact flow may adapt when appropriate.
- **Alternative Teaching Approaches:** If the learner struggles with the fixed dictionary definition, Wordly may provide alternative explanations such as:
  - Simpler English
  - Vietnamese explanation (when VI support is active)
  - Concrete everyday situations
  - Direct comparisons
  - Useful collocations
- **Definition Stability:** The fixed dictionary meaning must remain stable. AI explanations supplement the definition rather than replacing or altering it.

---

## One-Word Edge Case

A learner must be allowed to learn even if only one meaning is saved in My Words.

- **Never block learning** because the learner has fewer than 5 words.
- **1 meaning saved:**
  - Provide a short one-word learning experience.
  - After completion, optionally suggest exploring more words.
  - Suggestions may come from relevant tags, topics, difficulty groups, or related vocabulary.
  - Never force the learner to save more words.
- **2–4 meanings saved:**
  - Provide a focused mini-session.
- **5+ meanings saved:**
  - Create a fuller session using a suitable subset of saved meanings.

---

## Practice Structure

Practice should not randomly mix question types in a confusing order. Sessions follow clear pedagogical phases:

1. **Meaning / Recall**
2. **Explain**
3. **Context**
4. **Collocation / Natural Use**
5. **Independent Use**
6. **Compare** *(when relevant)*

- Multiple vocabulary meanings may be interleaved within the **same** phase.
- Not every word must appear in every phase during every session.
- Practice adapts dynamically based on existing evidence.

---

## Question Design

Questions must test vocabulary knowledge rather than accidental clues.

- **Avoid:**
  - Obviously absurd or comical distractors.
  - Correct answers always appearing in the same position.
  - Allowing part of speech alone to reveal the answer.
  - Repeatedly showing identical questions.
  - Treating immediate recognition as mastery.
- **Plausible Distractors:** Alternatives should fit the grammatical position so the learner must comprehend the meaning rather than eliminating options via grammar cues alone.
- **Distinguish Vocabulary from Grammar Evidence:** If a learner chooses a word whose intended meaning is reasonable but whose grammatical form does not fit:
  - Explain why the form does not fit.
  - Do not automatically conclude that the learner failed to understand the vocabulary.
  - Allow a retry when useful.

---

## Context Questions

Context must be rich and clear enough to establish the intended meaning.

- If multiple options appear naturally valid:
  1. First try adding clarifying context that makes the intended meaning unmistakable.
  2. Re-evaluate all options for naturalness.
- If multiple answers remain genuinely valid:
  - Accept multiple valid answers, OR
  - Explicitly frame the task as a nuance / best-fit question.
- **Never mark a natural English alternative wrong merely because it was not the pre-programmed answer.**

---

## Multiple Choice

A correct multiple-choice answer is evidence, but **not proof of mastery**.

A learner may answer correctly due to:
- Recognition rather than active recall
- Process of elimination
- Grammatical clues
- Position memorization
- Recent exposure or lucky guessing

Therefore, true mastery requires evidence from active recall, production, and delayed retrieval over time. Question ordering and option positions must vary.

---

## Explain

The learner explains a saved meaning in their own words.

- Evaluation focuses primarily on **conceptual understanding**.
- Grammar mistakes in the explanation must not automatically imply that the learner misunderstood the vocabulary.
- Feedback must highlight what was understood correctly and identify what aspect still needs work.

---

## Collocation / Natural Use

Teach how words naturally combine with other words.

- Questions may permit multiple valid combinations.
- If an expression is understandable but uncommon or unnatural:
  - Explain the stylistic or usage distinction.
  - Do not simply label it "wrong" without helpful context.

---

## Independent Use

Ask the learner to construct their own sentence using the word sense.

Evaluation evaluates multiple distinct dimensions:
1. Intended meaning
2. Vocabulary usage
3. Naturalness
4. Collocation
5. Grammar and form

If the learner understands the concept but makes a minor grammar or morphological error, acknowledge their vocabulary comprehension and explain the grammatical nuance. Prefer letting the learner retry over rewriting the sentence entirely for them.

---

## Compare

Compare is an advanced activity that typically appears near the end of a Practice session.

- Do **not** force Compare into every session.
- Introduce it when a pedagogical reason exists:
  - Two saved words share overlapping or easily confused meanings (e.g., *particular* vs. *specific*, *substantial* vs. *significant*).
  - The learner has previously confused them.
  - Dictionary relationships indicate a valuable contrast.
  - The learner explicitly requests to compare them.

---

## Evidence Hierarchy

Wordly evaluates what each interaction proves. Different activities carry different evidence weight:

| Activity | Evidence Strength |
| :--- | :--- |
| **Viewing a definition** | Very weak evidence |
| **Correct recognition / Multiple choice** | Weak-to-moderate evidence |
| **Correct contextual retrieval** | Moderate evidence |
| **Accurate explanation in own words** | Strong evidence of conceptual understanding |
| **Natural independent use without hints** | Strong evidence of productive capability |
| **Successful delayed retrieval** | Very strong evidence of retention |
| **Repeated delayed retrieval across time** | Strongest evidence toward mastery |

**Never treat a single correct answer as proof of mastery.**

---

## Word Status

Learning status is tracked per **SAVED MEANING/SENSE**, not merely per headword.

- **NEW:** Saved to My Words, but not yet learned.
- **LEARNING:** The learner has begun acquiring the meaning.
- **PRACTICING:** Basic understanding exists; recall and active use are being developed.
- **STRONG:** Evidence across multiple activities demonstrates reliable understanding and natural use.
- **MASTERED:** Supported by strong evidence including successful delayed retrieval across time. A word cannot become Mastered immediately after its first learning session.
- **NEEDS REVIEW:** Retention has degraded, the learner struggled during delayed retrieval, or a scheduled review is due.

---

## Internal Evidence Profile

User-facing status is kept distinct from detailed internal evidence metrics. Internal evidence records:

- Meaning comprehension score
- Recall accuracy
- Context recognition success
- Collocation familiarity
- Independent usage quality
- Common grammar / form difficulties
- Synonym and confusion relationships
- Delayed retrieval history
- Timestamp of last practice
- Timestamp of last successful retrieval
- Full review history
- Next scheduled review timestamp (`nextReviewAt`)

Not every internal metric needs to be exposed to the learner.

---

## Results and Achievement

Sessions conclude with both achievement recognition and actionable diagnostic feedback:

- **Achievement Summary:**
  - Correct count vs. total questions
  - Accuracy percentage
  - Overall progress indicators
  - Words improved
- **Learning Diagnosis:**
  - Successfully answered items
  - Items needing further reinforcement
  - Clear explanations of why an answer was incomplete or incorrect
  - Specific aspects to practice next
  - Status updates when earned (e.g., *Learning → Practicing*, *Practicing → Strong*)

*Avoid giving only an arbitrary numeric score or only a vague qualitative summary; combine achievement with specific diagnostic guidance.*

---

## Immediate Feedback

Provide concise, real-time feedback immediately after individual questions:
- *Correct*
- *Almost there*
- *Review this*

Include brief explanations whenever helpful. Do not defer critical misconceptions until the end of the session. Detailed learning patterns and status advancements are summarized at session completion.

---

## Review

Review consists of **delayed retrieval**, not immediate session repetition.

- **Goal:** Verify that knowledge has survived the passage of time.
- Avoid repeating identical questions.
- Vary the retrieval format, context, and prompts across reviews.
- **Cue Reduction Progression:**
  1. *Initial exposure:* Strong meaning and context cues.
  2. *First review:* Recall meaning without definition hints.
  3. *Later review:* Retrieve and apply within a brand-new sentence context.
  4. *Subsequent review:* Independent production without hints.
  5. *Advanced review:* Distinguish from subtle near-synonyms.

---

## Spacing and Review Scheduling

Do not enforce a rigid, universal interval (e.g., 1d → 3d → 7d → 14d → 30d) as if it fit all learners and words equally.

The architecture supports adaptive scheduling based on empirical signals:
- Previous retrieval success or failure
- Aggregate evidence strength
- Number of consecutive successful delayed recalls
- Inherent difficulty and error history
- Elapsed time since last successful retrieval
- Current mastery status

Every saved meaning manages its own `nextReviewAt` timestamp. V1 may initiate with a sensible baseline heuristic, but the system must remain architecturally modular so the scheduling algorithm can be refined over time.

---

## Learn Page

Do not create a separate "Review" area in the main navigation. The primary navigation remains:

`Wordly | Dictionary | My Words | Learn | EN / VI | Sign in`

The Learn page serves as the unified hub connecting all three stages:
- **Review Due:** Outstanding items ready for delayed retrieval (`Start Review`).
- **Practice:** Strengthen active recall and usage across saved meanings (`Practice Words`).
- **New Words:** Acquire saved meanings that have not yet been learned (`Learn New Words`).

---

## AI Architecture

AI is **not** required for every user interaction.

- **AI is best suited for:**
  - Evaluating free-form explanations in the learner's own words
  - Evaluating original example sentences
  - Nuanced comparison of near-synonyms
  - Providing alternative teaching analogies and explanations
  - Generating and validating rich context questions
  - Identifying acceptable alternative phrasing
  - Synthesizing long-term learner profiles
- **Deterministic systems handle:**
  - Storing saved words
  - Managing session state
  - Scheduling review intervals
  - Scoring and accuracy calculations
  - Fixed multiple-choice questions and answer shuffling
  - Review timing and queue management

*Avoid unnecessary AI round-trips when deterministic logic is faster, cheaper, and more predictable.*

---

## Learner Profile

Over time, Wordly synthesizes a broad learner profile from cumulative evidence:
- Search patterns
- Viewed word senses
- Saved meanings (intent)
- Practice performance and error types
- Delayed retrieval consistency
- Active independent usage
- Interacted topics, tags, and register preferences
- Estimated difficulty fit

*Search queries are weak evidence. Saving a word demonstrates learning intent. Successful explanation, production, and delayed retrieval provide strong evidence.*

---

## Feedback Tone

- Maintain a calm, encouraging, and constructive tone.
- **Never use judgmental or disparaging labels** (e.g., avoid *"bad vocabulary"*, *"weak learner"*, *"poor sentence"*).
- Pinpoint the exact linguistic or contextual discrepancy calmly.
- Encourage retries and guide the learner toward natural expression.

---

## Core Product Principle

Wordly should answer far more than:

> *"What does this word mean?"*

It guides the learner to answer:

> **"Do I actually understand this meaning?"**  
> **"Can I recall it?"**  
> **"Can I use it naturally?"**  
> **"Do I still remember it later?"**  
> **"What exactly should I practice next?"**
The Learn page serves as the unified hub connecting all three stages:
- **Review Due:** Outstanding items ready for delayed retrieval (`Start Review`).
- **Practice:** Strengthen active recall and usage across saved meanings (`Practice Words`).
- **New Words:** Acquire saved meanings that have not yet been learned (`Learn New Words`).

---

## AI Architecture

AI is **not** required for every user interaction.

- **AI is best suited for:**
  - Evaluating free-form explanations in the learner's own words
  - Evaluating original example sentences
  - Nuanced comparison of near-synonyms
  - Providing alternative teaching analogies and explanations
  - Generating and validating rich context questions
  - Identifying acceptable alternative phrasing
  - Synthesizing long-term learner profiles
- **Deterministic systems handle:**
  - Storing saved words
  - Managing session state
  - Scheduling review intervals
  - Scoring and accuracy calculations
  - Fixed multiple-choice questions and answer shuffling
  - Review timing and queue management

*Avoid unnecessary AI round-trips when deterministic logic is faster, cheaper, and more predictable.*

---

## Learner Profile

Over time, Wordly synthesizes a broad learner profile from cumulative evidence:
- Search patterns
- Viewed word senses
- Saved meanings (intent)
- Practice performance and error types
- Delayed retrieval consistency
- Active independent usage
- Interacted topics, tags, and register preferences
- Estimated difficulty fit

*Search queries are weak evidence. Saving a word demonstrates learning intent. Successful explanation, production, and delayed retrieval provide strong evidence.*

---

## Feedback Tone

- Maintain a calm, encouraging, and constructive tone.
- **Never use judgmental or disparaging labels** (e.g., avoid *"bad vocabulary"*, *"weak learner"*, *"poor sentence"*).
- Pinpoint the exact linguistic or contextual discrepancy calmly.
- Encourage retries and guide the learner toward natural expression.

---

## Core Product Principle

Wordly should answer far more than:

> *"What does this word mean?"*

It guides the learner to answer:

> **"Do I actually understand this meaning?"**  
> **"Can I recall it?"**  
> **"Can I use it naturally?"**  
> **"Do I still remember it later?"**  
> **"What exactly should I practice next?"**