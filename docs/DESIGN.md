# Wordly — Design Specification

## Design Direction & Philosophy

Wordly is a calm, learning-focused English vocabulary environment.

The product should feel:

- **Calm:** Free of visual noise, urgent badges, or sensory overload.
- **Readable:** Comfortable typography and generous line spacing suited for extended reading.
- **Natural:** Familiar web patterns and clear, human copy rather than system terminology.
- **Lightweight:** Fast to scan, free of unnecessary containers and decorative cards.
- **Familiar:** Standard interactions (e.g., clickable titles, standard checkboxes) that require no explanation.
- **Learning-focused:** Every visual element exists to support comprehension, recall, or usage.

Avoid making Wordly look like:
- An enterprise admin dashboard or analytics panel
- A generic AI-generated SaaS tool
- An intimidating academic or school form
- A heavily gamified application with badges, streaks, or confetti

**Core Hierarchy Principle:**
> **Content first. Controls second. Metadata last.**

---

## Reading Surface & Palette

Wordly adopts a softer, paper-like reading surface to minimize eye fatigue during extended study sessions.

- **Background:** Warm or neutral off-white surface.
- **Primary Text:** Dark, near-black for high legibility without harsh high-contrast glare.
- **Secondary Text:** Softer neutral gray for supporting text and context.
- **Borders & Dividers:** Subtle, low-contrast neutral lines used sparingly.
- **Restrained Differences:** Minimal layer separation; avoid heavy drop shadows or abrupt card elevations.

**Constraints:**
- Do NOT use harsh pure `#FFFFFF` background as a strict rule.
- Do NOT make the background strongly yellow or sepia.
- Do NOT use decorative gradients or patterned backgrounds.
- Do NOT lower contrast to the point of hurting accessibility.

**Appearance Mode Readiness:**
Design tokens should cleanly support future appearance themes:
- `Light`
- `Soft` (default comfortable reading surface)
- `Dark`

Do not implement user-facing Appearance settings in V1.

---

## Accent Color

Use a single restrained accent color for intentional interactive states:
- Primary call-to-action buttons
- Active/selected navigation and filter controls
- Text links
- Learning progress indicators
- Key interactive highlights

Do not introduce competing saturated colors across the interface.

---

## Visual Clutter Reduction

Do not solve visual hierarchy by wrapping every piece of information in a container.

**Avoid Excessive:**
- Cards and nested cards
- Heavy borders and drop shadows
- Uppercase eyebrow tags (`CATEGORY`, `STATUS`, `STAGE`)
- Status pills, badges, and chips
- Redundant helper captions and instructional microcopy
- Duplicated progress labels

**Prefer Natural Structure:**
- Clear typographic scale
- Purposeful whitespace
- Consistent baseline alignment
- Subtle hairline horizontal rules

The Learn experience in particular must feel like an open, focused reading space, not a multi-field administrative form.

---

## Friction & Common-Sense UX

Before introducing any UI control or layout element, evaluate:
- Is this element strictly necessary?
- Is there an established, familiar web convention for this task?
- Does it require extra clicks or unnecessary scrolling?
- Does the learner have to memorize a Wordly-specific symbol or rule?
- Is identical information repeated on the screen?
- Does it lead to an unnecessary confirmation dead-end?
- Does this layout remain clean and performant with 10, 100, or 500+ saved items?

Convenience and direct interaction are foundational design requirements.

---

## Typography Hierarchy

Typography establishes primary structure. Avoid numerous subtle, arbitrary font sizes.

**Approximate Desktop Hierarchy:**

| Role | Size Range | Purpose |
| :--- | :--- | :--- |
| **Headword / Major Display** | 32–36px | Main dictionary entry word |
| **Page Title** | 28–32px | Primary view titles (My Words, Learn, Review) |
| **Major Section Heading** | 20–24px | Distinct page sections (Word Connections, Synonyms) |
| **Sense Heading** | 18–20px | Numbered sense headings (`1. Common meaning`, `2. Less common meaning`) |
| **Primary Definition / Body** | 16–18px | English definitions, main instructional prompts |
| **Supporting Body** | 14–16px | Contextual examples, Vietnamese support, explanations |
| **Metadata / Tags** | 12–14px | Parts of speech, IPA, domain tags (`Academic`, `IELTS`) |

*Exact responsive sizes adjust smoothly for mobile viewports.*

`1. Common meaning` and `2. Less common meaning` are real typographic sense headings, not tiny metadata pills.

---

## Animation

Motion must be minimal, functional, and non-distracting.
- Permitted: Crisp, brief transitions for button states, dropdown reveals, modal dialogues, and view switches.
- Avoid: Decorative float effects, animated gradients, confetti, or slow page transitions.

---

## Primary Navigation

**Desktop Navigation Layout:**

`Wordly | Dictionary | My Words | Learn | Review | EN / VI | Sign In`

- **Wordly:** Product brand identifier.
- **Dictionary (`/`):** Primary search and exploration.
- **My Words (`/my-words`):** Saved vocabulary library and folder organization.
- **Learn (`/learn`):** Active acquisition and initial memory formation.
- **Review (`/review`):** Delayed retrieval retention queue.
- **EN / VI:** Bilingual support toggle.
- **Sign In:** Account authentication entry point.

**Rules:**
- **Practice** is an internal activity/mode, NOT a top-level nav link.
- **Writing** must NOT appear anywhere in V1 navigation.

---

## Bilingual Support Toggle (EN / VI)

Positioned prominently in the main navigation.

- **EN Mode:** English definitions, examples, and prompts are primary.
- **VI Mode:** Vietnamese support appears directly underneath corresponding English content. English remains visible.
- **Behavior:**
  - Fresh load / browser reload defaults to **EN**.
  - Switching to **VI** persists across client-side route transitions (Dictionary ↔ My Words ↔ Learn ↔ Review).
  - Language selection is not durably persisted across hard reloads for now.
- **Scope:** Prioritize Vietnamese for definitions, examples, feedback, and complex instructions. Standard UI chrome (*Continue*, *Exit session*, nav labels) does not require Vietnamese translation.

---

## Dictionary Reading Hierarchy

Dictionary entries present information in a clean, top-to-bottom reading flow:

1. **Header:**
   - Headword (prominent, 32–36px)
   - Pronunciation speaker icon (audio playback; use an audio speaker icon, never a video play arrow)
   - Part of speech + IPA
   - Word-level tags (e.g., `Academic`, `IELTS`) positioned adjacent to header metadata

2. **Meanings (Senses):**
   - Sense 1 heading: `1. Common meaning` (18–20px heading)
   - English definition (16–18px)
   - Vietnamese translation/support (when VI is active)
   - Contextual example sentence
   - `+ Add` action button

   - Sense 2 heading: `2. Less common meaning` (18–20px heading)
   - English definition
   - Vietnamese support
   - Contextual example sentence
   - `+ Add` action button

3. **Subsequent Sections:**
   - Word Connections (roots, prefixes, suffixes, word family)
   - Collocations
   - Synonyms

**Collocation Placement:**
Collocations must be positioned so they do not disrupt the reading flow between primary senses. Data relationships between senses and collocations remain intact internally even when collocations are displayed grouped later.

---

## Tag Rules

- **Word-Level Tags:** Pertain to the entire entry (e.g., `Academic`, `IELTS`, topic categories). Display near the headword metadata.
- **Sense-Specific Tags:** Pertain only to a particular meaning (e.g., `Formal`, `Medical`). Display directly with that sense.
- **Frequency Headings:** `1. Common meaning` and `2. Less common meaning` are typographic section headings, NOT tags, and are NOT clickable.

---

## My Words Layout & Interaction

My Words is the learner's vocabulary library. It must stay lightweight, scannable, and efficient for collections of 10 to 500+ items.

- **Top Controls:**
  - Search input for saved vocabulary
  - Folder navigation (`All Words`, `Folders`, `+ New folder`)
  - Bulk action toolbar (appears when items are checked: `X selected`, `Learn`, `Add to folder`, `Remove`)
- **Row Anatomy:**
  - Standard checkbox (for selection)
  - Optional simple unlearned marker (`★`)
  - **Clickable Headword:** Clicking the word navigates directly to the Dictionary entry for that word and highlights the saved sense. Do NOT hide dictionary access behind a secondary menu (`••• → View in Dictionary`).
  - Part of speech
  - Concise meaning summary
  - Secondary actions (e.g., direct remove)
- **Status Cleanliness:**
  - Do NOT display prominent text status labels (`Learning`, `Strong`, `Mastered`) under every row by default.
  - Do NOT implement a complex palette of colored status icons.
  - The star (`★`) is a design hypothesis for marking unlearned items, not a rigid architectural requirement.

---

## Learn UI & Interaction

The Learn interface creates initial understanding and memory in a calm, focused environment.

- **Atmosphere:** Feels like an open workspace, not an exam or test form.
- **Single Progress Indicator:** Use one clear progress indicator (e.g., `Word 1 of 3 · Understand`). Never duplicate progress with redundant labels like `STEP 1 OF 4 · UNDERSTAND`.
- **Learner Language:** Use clear, human headings:
  - `Meaning` (not `FIXED DICTIONARY MEANING`)
  - `Another way to think about it` (not `ADDITIONAL EXPLANATION`)
  - `What does it mean?` (for recall prompt)
  - `Use it` (for sentence creation)
- **Support Prompt:** Use the natural question **"Not clear yet?"** when offering alternative explanations (never *"Help me understand"*).
- **Exit Session:**
  - Default state: Quiet, neutral text button.
  - Hover / Focus state: Subtle, restrained red/destructive styling.
  - Never make the Exit button permanently red.
- **Zero Dead-End Friction:**
  - No *"I understand"* button to acknowledge reading.
  - No *"Response recorded"* interim screen.
  - Provide direct, continuous progression between steps.

---

## Interaction Consistency: "+ Add"

- `+ Add` always saves the exact combination of:
  `word + part of speech + specific meaning`
- Upon saving, the control transitions immediately to:
  `+ Add → ✓ Added`
- `✓ Added` indicates confirmed saved state. It does not act as an accidental remove toggle in the dictionary view. Removal is handled in My Words.
- Apply this pattern consistently across Dictionary senses, Word Connections, and Synonyms.

---

## Responsive & Touch Behavior

- Mobile-first architecture with generous desktop reading comfort.
- Essential actions must never depend on hover states.
- Touch targets must measure at least 44×44px on mobile devices.