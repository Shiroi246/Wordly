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

Wordly uses a clean, calm, modern warm-ivory paper foundation suited to extended study sessions. Keep it near-white and neutral; it should not read as yellow, beige, sepia, parchment, or vintage paper.

- **Background:** Soft warm-ivory near-white.
- **Surfaces:** Normal surfaces sit slightly lighter than the page; interactive surfaces may approach white.
- **Primary Text:** Warm charcoal for high legibility without harsh high-contrast glare.
- **Secondary Text:** Warm-neutral gray for supporting text and context.
- **Borders & Dividers:** Subtle warm-neutral lines used sparingly.
- **Restrained Differences:** Minimal layer separation; avoid heavy drop shadows or abrupt card elevations.

**Constraints:**
- Do NOT make the background visibly yellow, beige, sepia, or parchment-like.
- Do NOT use decorative gradients or patterned backgrounds.
- Do NOT lower contrast to the point of hurting accessibility.

**Future / Optional — Appearance Modes:**
If appearance modes are explored later, design tokens may support:
- `Light`
- `Soft` (default comfortable reading surface)
- `Dark`

User-facing appearance settings are not required for MVP.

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

The Practice experience in particular must feel like an open, focused reading space, not a multi-field administrative form.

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
| **Learning Target** | 34–36px | Strongest learning element in an exercise |
| **Headword / Major Display** | 32–36px | Main dictionary entry word |
| **Page Title** | 28–32px | Primary view titles (My Words, Practice, or future views) |
| **Major Section Heading** | 20–24px | Distinct page sections (Word Connections, Synonym) |
| **Sense Heading** | 18–20px | Numbered sense/part-of-speech headings when needed |
| **Question / Prompt** | 20–22px | Exercise prompt and feedback heading |
| **Primary Definition / Body** | 16–18px | English definitions, main instructional prompts |
| **Answer Text** | 18px | Exercise choices and primary answer text |
| **Supporting Body** | 14–16px | Contextual examples, Vietnamese support, explanations |
| **Control** | 13–14px | Compact interactive labels |
| **Metadata / Tags** | 12–14px | Parts of speech, IPA, domain tags (`Academic`, `IELTS`) |

Use the same visual scale for a role across Dictionary, My Words, and Practice; if a role changes responsively, apply that adjustment consistently.

Use a shared role-based type scale across Dictionary, My Words, and Practice. The same role should use the same visual scale; use content hierarchy to choose roles rather than assigning sizes independently by component.

---

## Animation

Motion must be minimal, functional, and non-distracting.
- Permitted: Crisp, brief transitions for button states, dropdown reveals, modal dialogues, and view switches.
- Avoid: Decorative float effects, animated gradients, confetti, or slow page transitions.

---

## Navigation and Controls

Use clear, familiar navigation and control patterns. This document does not define which product areas or routes must exist; refer to `PRODUCT.md` for product scope.

- Keep navigation visually distinct from page content without making it dominant.
- Use recognizable controls and clear labels.
- A compact visual control may use a larger accessible hit target; keep hit regions comfortable and avoid overlap.
- State changes should normally change color, surface, border, icon, or label without unnecessary geometry or layout shifts.
- Do not add product areas, routes, or actions solely to satisfy a visual layout.
- Writing explanations and sentences within vocabulary learning are compatible with this design. A separate Writing area is outside the current MVP scope.

---

## Bilingual Support Toggle (EN / VI)

When present, the EN / VI control should be easy to find without competing with the learning content.

- **EN Mode:** English definitions, examples, and prompts are primary.
- **VI Mode:** Vietnamese support appears directly underneath corresponding English content. English remains visible.
- **Scope:** Prioritize Vietnamese for definitions, examples, feedback, and complex instructions. Standard UI chrome (*Continue*, *Exit session*, nav labels) does not require Vietnamese translation.

Language behavior and persistence are defined in `PRODUCT.md`, not here.

---

## Dictionary Reading Hierarchy

When dictionary information is displayed, use a clean, top-to-bottom reading hierarchy:

1. **Header:**
   - Headword (prominent, 32–36px)
   - Pronunciation speaker icon (audio playback; use an audio speaker icon, never a video play arrow)
   - Part of speech + IPA
   - Any relevant discovery tags positioned near header metadata

2. **Meanings (Senses):**
   - Sense 1 heading/number when useful (18–20px heading)
   - English definition (16–18px)
   - Vietnamese translation/support (when VI is active)
   - Contextual example sentence
   - A clear action for intentionally saving that exact meaning

   - Sense 2 heading/number when useful (18–20px heading)
   - English definition
   - Vietnamese support
   - Contextual example sentence
   - A clear action for intentionally saving that exact meaning

3. **Subsequent Sections:**
   - Word family / connections (roots, prefixes, suffixes, related forms)
   - Collocations
   - Synonym

Keep collocations visually associated with the relevant meaning without disrupting the reading flow between senses. Specific content and meaning/tag behavior are defined in `DICTIONARY.md`.

---

## Tag Rules

Follow the distinction between discovery tags and frequency headings defined in `DICTIONARY.md`. Do not invent additional tag categories or behavior in the design layer.

---

## My Words Visual Principles

Keep saved meanings lightweight and scannable. Make the headword an obvious, direct navigation target when that interaction is present; do not hide the common Dictionary action in a secondary menu.

- Avoid prominent learning labels or complex colorful status icon systems.
- Search, folders, organization, and bulk actions are future/optional capabilities, not MVP requirements.
- If bulk selection is supported, use familiar checkboxes/tick selection. Do not use multi-state circles or custom status controls as selection controls.
- Treat a star (`★`) for newly saved meanings as an optional visual hypothesis, not a required interaction or data model.
- Keep secondary actions visually secondary. The exact action placement is feature behavior and should follow `MY_WORDS.md`.

---

## Practice UI & Interaction

Learning surfaces should create understanding and support active use in a calm, focused environment.

- Prefer open, focused reading layouts over exam-like forms.
- Use clear, human labels and one coherent progress treatment when progress is shown.
- Avoid redundant confirmation steps, dead ends, and repeated information.
- Keep exit controls neutral by default; any destructive styling should be restrained and contextual.
- Learning sequence and instructional wording are defined in `LEARNING.md`, not here.

## Feedback colours (answers and results)

Learner feedback colour carries one meaning each, always with a non-colour cue (icon and words):

- **Neutral** — unchecked, ordinary and selected-but-not-graded states. A selection must never look like success.
- **Amber** — needs another look; nothing is revealed and it does not imply which answer is wrong.
- **Green** — confirmed correct only.
- **Red** — a confirmed wrong learner response after the answer may be revealed, restrained (light background, clear border/text/icon). Never red for uncertainty, review, a vocabulary chooser or validation before grading, and never a whole large card.

Translation (Vietnamese) text stays secondary and does not take a state colour. Existing Practice feedback already uses the same success/danger tokens.

## Interaction Principles

- Prefer mainstream, familiar controls over custom interaction systems.
- Make primary actions easy to discover and secondary actions visually quieter.
- Do not require hover to discover or operate essential actions.
- Product actions and their semantics are defined in the relevant feature document; visual styling must not create new product requirements.

---

## Responsive & Touch Behavior

- Mobile-first architecture with generous desktop reading comfort.
- Essential actions must never depend on hover states.
- Ensure touch targets are comfortable and usable on mobile; do not rely on hover states for essential actions.

## Scope and Document Authority

This document is authoritative for visual and interaction principles only. It must not introduce product areas, routes, data models, or feature requirements. `PRODUCT.md` defines product intent, MVP priorities, and current/future scope; feature behavior is defined in `DICTIONARY.md`, `MY_WORDS.md`, and `LEARNING.md`.