# Wordly — Product Specification

## Product

Wordly is a dictionary-first vocabulary-learning product built around understanding and actively using meanings, rather than memorizing word-definition pairs.

The core loop is:

Discover/Search → Understand a meaning → Save that meaning → Learn/Practice → Reuse/Review

The user controls which specific meanings enter their learning system. Users can search and explore without being forced into a learning session.

---

## Target Market

Initial market: Vietnam.

Do not build Wordly only for IELTS learners or force CEFR levels as the primary structure.

Learners may eventually choose dimensions such as Beginner, IELTS, topic, or difficulty. These are future possibilities, not required MVP paths. Topic alone must not be treated as a measure of difficulty.

---

## Core Product Structure

The current MVP centers on:

1. **Dictionary**  
   *Purpose:* Search, understanding, and exploration of vocabulary.
2. **My Words**  
   *Purpose:* Personal library of meanings the learner explicitly saved.
3. **Learn**  
   *Purpose:* Help learners understand and actively use saved meanings.

Practice may be an activity within the learning experience. A dedicated Practice navigation area is not required for MVP.

Writing explanations and example sentences as part of Learn/Use is valid and expected. A dedicated Writing product area, large writing workflow, and advanced AI writing assistant are deferred; they are not MVP requirements.

Review and reuse remain part of the long-term learning loop. A dedicated `/review` route or primary navigation item is not required for MVP.

---

## Core Loop

Discover/Search
→ understand a meaning
→ save that meaning
→ Learn/Practice
→ reuse/review over time

---

## Dictionary-first Model

Dictionary is the primary entry point.

Typical flow:

Search / Explore
→ View a word and its meanings in context
→ Learner chooses a specific meaning
→ Save that exact meaning to My Words
→ Learn/use it, then return to reuse or review it over time

Never automatically add a displayed word to My Words. The learner must explicitly choose which specific meaning to save.

---

## Sense-Level Vocabulary

A user saves:

word + part of speech + specific meaning (sense)

Never save merely the word itself.

Example:

`issue` · noun = a problem or subject being discussed  
and  
`issue` · verb = to officially provide something  

are completely separate saved learning items. Any learning state or future review evidence belongs to the specific meaning, not to the headword as a whole.

---

## Language Support (EN / VI)

The EN / VI toggle provides bilingual learning support, NOT a full interface translation.

- **Reload Behavior:** EN is the default after a full browser page load or hard reload.
- **Client Route Persistence:** When the learner switches to VI, client-side navigation between Wordly routes preserves VI during that client session.
- **No Durable Storage:** Do not persist language selection in `localStorage` across hard reloads for now.
- **Bilingual Display:** In VI mode, English remains visible and primary; Vietnamese support appears underneath the English content.
- **Content Priority:** Prioritize Vietnamese support for core learning content:
  - Definitions
  - Contextual examples
  - Alternative teaching explanations
  - Nuance and feedback guidance
  - Complex learning instructions
- **UI Chrome:** Simple UI controls and navigation elements (e.g., *Continue*, *Exit session*, progress numbers, nav links) do not require Vietnamese translation.

---

## Guest Users

Visitors should receive useful value before being asked to create an account. Guests may save roughly 5–10 meanings locally; Wordly may warn that locally saved meanings can be lost and may later encourage login to protect progress. Exact thresholds, prompt copy, and reminder behavior are not fixed MVP requirements.

Do not force login immediately or interrupt the learner aggressively.

## MVP Scope and Priorities

The MVP priority is a sound end-to-end vocabulary loop:

Search a word → inspect multiple meanings → choose and save one meaning → see it in My Words → start Learn with even one saved meaning → understand, explain, and use it → receive useful feedback as that capability becomes available → finish a short session → return later to continue learning or review.

Mock data is acceptable while validating the interaction model. Production dictionary APIs, authentication, database infrastructure, and advanced AI personalization are not prerequisites for validating the core experience.

---

## AI vs. Deterministic Architecture

Future architecture may use deterministic systems for routine operations and AI where subjective judgment or adaptive generation adds value. This is a direction, not a requirement to build AI or infrastructure before the MVP core loop works.

- **Deterministic systems may handle:**
  - Storing and retrieving saved vocabulary
  - Folder creation, assignment, and management
  - Word selection and multi-item bulk actions
  - Client-side navigation and route state
  - Status updates and review scheduling timestamps
  - Scoring, metrics, and progress calculations
  - Fixed test questions and distractor shuffling

- **AI may eventually help with:**
  - Generating alternative teaching analogies and simplified explanations
  - Evaluating free-form explanations in the learner's own words
  - Evaluating original learner sentences across multiple linguistic dimensions
  - Nuanced comparison of easily confused words or near-synonyms
  - Context question generation and plausibility validation
  - Recognizing valid alternative phrasing and dialect variations
  - Long-term learner profile synthesis

---

## Learner Profile

Future personalization may use accumulated signals such as:
- Search patterns (weak signal)
- Viewed dictionary senses (interest)
- Saved meanings (explicit learning intent)
- Learn activity and completion patterns
- Practice performance and error distributions
- Delayed retrieval accuracy in Review
- Active, independent sentence production
- Topics, tags, and register engagement
- Approximate difficulty fit

These signals may help estimate interests, approximate difficulty fit, and passive versus active vocabulary patterns. Do not treat one action as proof of proficiency, interest, or mastery. Personalization should emerge from accumulated evidence and must not introduce premature architecture complexity.

---

## Product Principles

- **Content First, Controls Second, Metadata Last:** Prioritize what the learner came to read and learn.
- **User Choice Over Forced Paths:** The learner controls their vocabulary and pace.
- **Active Vocabulary Over Passive Recognition:** Support comprehension and natural production, not only recognition.
- **AI to Stimulate Thinking:** When introduced, AI should assist and guide rather than replace learner effort.
- **Calm, Constructive Feedback:** Never use judgmental or disparaging language.
- **Simplicity and Purpose:** Keep interactions lightweight; do not add features without a clear learning purpose.

## Documentation Authority

- `PRODUCT.md` is authoritative for product intent, MVP priorities, and current versus future scope.
- `DICTIONARY.md`, `MY_WORDS.md`, and `LEARNING.md` are authoritative for feature-specific behavior within the scope set by this document. They should label undecided or future behavior as optional rather than making it an MVP requirement.
- `DESIGN.md` is authoritative for visual and interaction principles only. It must not silently introduce product areas, routes, data models, or feature requirements.
- When documents conflict, this document governs product scope; feature documents govern details within that scope; design guidance governs presentation and interaction.