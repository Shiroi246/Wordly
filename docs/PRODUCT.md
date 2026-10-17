# Wordly — Product Specification

## Product

Wordly is a dictionary-first English vocabulary learning platform.

The core goal is not simply to help users recognize definitions. Wordly helps users understand a word, choose the exact meaning they want to learn, explain that meaning in their own words, and use it correctly.

Core principle:

Understand → Choose → Learn → Explain → Use → Remember

The user controls which vocabulary enters their learning system.

---

## Target Market

Initial market: Vietnam.

Wordly should not be built only for IELTS learners. It supports differentiated learning paths:

- **Beginner:**
  - More Vietnamese explanations and bilingual support
  - Simpler English definitions and explanations
  - Concrete everyday examples and clear situational contexts
  - Less early emphasis on complex nuance, formal register, or academic collocations

- **IELTS / Advanced:**
  - English-first learning experience
  - Focus on academic vocabulary, formal register, and precision
  - Strong emphasis on collocations, natural usage, and semantic nuance

Do not force rigid CEFR levels (such as A1–C2) in V1. Additional learning paths may be added later.

---

## Core Product Structure

Wordly is structured around four primary areas:

1. **Dictionary**  
   *Purpose:* Fast search, understanding, and exploration of vocabulary.
2. **My Words**  
   *Purpose:* Personal vocabulary library and organization.
3. **Learn**  
   *Purpose:* Create initial understanding and memory for newly saved meanings.
4. **Review**  
   *Purpose:* Return to vocabulary after time has passed to test retention through delayed retrieval.

**Practice** is an internal learning activity/mode that builds evidence across saved meanings; it is NOT a fifth primary navigation item.

**Writing** is strictly NOT part of V1. Do not display unfinished Writing features or "Coming Soon" links.

---

## Core Loop

Dictionary
→ save exact meaning
→ My Words
→ Learn
→ Practice
→ time passes
→ Review
→ updated learning evidence

---

## Dictionary-first Model

Dictionary is the primary entry point.

Typical flow:

Search / Explore  
→ View a word  
→ Understand its meanings in context  
→ Learner chooses a specific meaning  
→ Add that exact meaning to My Words  
→ Learn, practice, and review saved meanings over time  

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

are completely separate learning items with distinct learning states, evidence profiles, and review schedules.

---

## Language Support (EN / VI)

The EN / VI toggle provides bilingual learning support, NOT a full interface translation.

- **Reload Behavior:** EN is the default after a full browser page load or hard reload.
- **Client Route Persistence:** When the learner switches to VI, client-side navigation between primary areas (Dictionary, My Words, Learn, Review) preserves VI.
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

Visitors can explore the dictionary and save vocabulary without an account.

- **Local Storage:** Guest learners can save approximately 5–10 meanings locally before Wordly encourages account creation.
- **Sign-in Prompt:** The prompt explains:
  > **"Keep your words"**  
  > Sign in to keep your saved words and access them on other devices.
- **Data Warning:** Words saved without an account are stored only on this device and may be lost if browser data is cleared.
- Do not immediately block or interrupt the learner aggressively.

---

## AI vs. Deterministic Architecture

Wordly uses AI purposefully where subjective judgment or adaptive generation adds genuine value, avoiding unnecessary AI calls for routine operations.

- **Deterministic Systems Handle:**
  - Storing and retrieving saved vocabulary
  - Folder creation, assignment, and management
  - Word selection and multi-item bulk actions
  - Client-side navigation and route state
  - Status updates and review scheduling timestamps
  - Scoring, metrics, and progress calculations
  - Fixed test questions and distractor shuffling

- **AI Systems Handle:**
  - Generating alternative teaching analogies and simplified explanations
  - Evaluating free-form explanations in the learner's own words
  - Evaluating original learner sentences across multiple linguistic dimensions
  - Nuanced comparison of easily confused words or near-synonyms
  - Context question generation and plausibility validation
  - Recognizing valid alternative phrasing and dialect variations
  - Long-term learner profile synthesis

---

## Learner Profile

Over time, Wordly synthesizes a comprehensive learner profile from cumulative interaction signals:
- Search patterns (weak signal)
- Viewed dictionary senses (interest)
- Saved meanings (explicit learning intent)
- Learn activity and completion patterns
- Practice performance and error distributions
- Delayed retrieval accuracy in Review
- Active, independent sentence production
- Topics, tags, and register engagement
- Approximate difficulty fit

Proficiency is never inferred from an isolated interaction. Saved words show intent; active explanation, production, and successful delayed retrieval provide durable evidence of mastery.

---

## Product Principles

- **Content First, Controls Second, Metadata Last:** Prioritize what the learner came to read and learn.
- **User Choice Over Forced Paths:** The learner controls their vocabulary and pace.
- **Active Vocabulary Over Passive Recognition:** Deep comprehension and natural production over rote memorization.
- **AI to Stimulate Thinking:** AI assists and guides; it does not replace learner effort.
- **Calm, Constructive Feedback:** Never use judgmental or disparaging language.
- **Simplicity and Purpose:** Keep interactions lightweight; do not add features without a clear learning purpose.