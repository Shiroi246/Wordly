# Wordly — Reading Questions & Content Authoring Specification

## Status

**Reading Questions V1 is implemented as a learner-flow experiment on one dedicated passage** (`/reading/cities-congestion`). This document records the Reading Questions direction, the V1 behavior (section 7) and the Reading content-authoring rules. It is a feature document: it works within `docs/PRODUCT.md` and is not overridden by `docs/DESIGN.md`.

- Reading lookup and semantic-target behavior is specified in `docs/LOOKUP.md` and is **frozen at commit `e11c10c`**. This document does not change it.
- The Day 0 flow in `docs/PRODUCT.md` and `docs/LEARNING.md` stays frozen. Reading Questions sit before it and hand off to it unchanged.

---

## 1. Direction

New Reading product direction:

**Read → Check understanding → Questions → Review evidence → Vocabulary lookup → Practice**

- The learner reads, then may check their understanding with comprehension questions about the passage.
- A question that was answered wrongly or with uncertainty leads the learner back to the evidence for it.
- In the evidence, the learner rereads and inspects words and phrases with the **existing lookup system** (`docs/LOOKUP.md`). Saving remains intentional and sense-specific, and Practice still works on saved exact meanings.
- For a passage with questions, `Check your understanding` is the end-of-passage action; `Finish reading` is not. Passages without questions keep their original ending.
- The entry paths are unchanged: Reading-first and Dictionary-first both remain valid, and Reading may still end with zero saved meanings.

## 2. What a wrong answer means

- A wrong or uncertain answer identifies **where comprehension may have broken down**. It does **not** prove that the learner does not know a particular word, phrase or grammar point.
- Wordly must **not automatically diagnose vocabulary** from a wrong answer: no "you missed X because you don't know word Y", no auto-saving, and no auto-highlighting of words as unknown.
- This applies the existing rules that one learner action is not proof of proficiency, interest or mastery, and that Wordly must not pre-highlight words as if it knew what the learner does not know.
- Question authoring may record, as content metadata, the evidence region, its lexical units, its grammar/discourse features and plausible reasons for a wrong answer. These describe possible breakdown points. They are authoring aids and must not be shown to the learner as a diagnosis of their vocabulary.

## 3. Evidence review

- Each question is tied to an **exact evidence span** in the Wordly passage, kept as authoring / content-QA data. The learner is shown the evidence **paragraph**, not the span.
- **`Review in reading`** (and `See it in the reading` for a resolved question) returns the learner to that evidence paragraph in the passage.
- The learner then rereads and may click any word or phrase. Lookup, promotion, `Also here: …`, save and Vietnamese support behave exactly as `docs/LOOKUP.md` specifies.
- A question is **invalid** if its answer cannot be grounded clearly in the Wordly passage, or if it can be answered from general knowledge without reading.
- V1 returns the learner to the evidence **paragraph** and marks that paragraph lightly. See section 7.

## 4. Question design

A Reading Questions POC tested this mix on one passage:

1. True / False / Not Given — contradiction
2. Sentence completion — detail / reference
3. True / False / Not Given — unsupported information
4. Multiple choice — cause / effect
5. Multiple choice — contrast / qualification

- **This mix is not mandatory** for future passages. Question types, number and skills should fit the passage. Do not force a type the passage does not genuinely support (matching information was left out of the POC for that reason).
- Every question records: type, prompt, options if any, correct answer, evidence paragraph, exact evidence span in the Wordly passage, a short explanation, the comprehension skill tested and an estimated question difficulty.
- A Not Given question holds only if the passage truly never states or implies the answer. It carries the highest risk of being wrong or arguable and needs a careful human check.

## 5. Content authoring and provenance

- Future Reading content should be **grounded in reputable real sources**, then **independently written or adapted** for Wordly. Do not copy source prose and do not closely paraphrase source sentences.
- **Preserve provenance** for each passage: which sources were actually read, which parts, and which claim rests on which source and location. Distinguish content actually read from search snippets and from inference. Never use a search snippet as factual evidence.
- Copy checks are a human judgment supported by a mechanical comparison (for example, longest shared word run against the sources read). The mechanical check cannot detect close structural paraphrase, so an editor still reads the passages that follow a source most closely.
- **Difficulty is assessed after the passage and its questions exist.** Do not pre-assign a difficulty level before writing, and **do not expose uncalibrated difficulty labels to learners** yet. A provisional internal label is acceptable for authoring notes only, and it needs calibration against real learner behavior before it means anything.
- The POC did not insert vocabulary deliberately to make a passage "harder". Keep that rule.

### Firecrawl

- **Firecrawl is an internal source-research and content-authoring tool.** It is **not a learner-facing runtime dependency**, and Wordly must not call it from product code.
- It was tested successfully on this task. Source discovery and open HTML extraction were useful. Long PDFs can be expensive and unreliable: an 85-page PDF cost 89 credits per scrape, the page-limit option was ignored, and the targeted-query mode failed once while still billing.
- A future authoring workflow therefore needs **bounded source reading and credit controls**: prefer open-access HTML, set a credit budget per source, and read by section.
- **Do not automate the Firecrawl content pipeline yet.** This is consistent with `docs/PRODUCT.md`, which does not make an AI-generated exercise pipeline or corpus infrastructure a current requirement.

## 6. The first POC

- A source-grounded Reading POC was completed from verified material read from OECD, ScienceDirect and NBER sources on urban transport policy.
- It produced an original passage of about 530 words, **`Why Cities Struggle to Clear Their Roads`**, and 5 comprehension questions, each with an exact evidence span in the passage.
- It is the V1 experiment content, added as its own passage entry. The existing passages are **not** replaced and carry no questions.
- Do not restart Reading Questions from the older `Rethinking urban transport` passage, and do not ask for that passage's full text. Use the POC content.

## 7. Reading Questions V1 (implemented)

Code: `src/lib/reading/questions.ts` (model and state), `src/data/cities-congestion.ts` (content), `src/components/prototype/reading-questions.tsx` (UI), wired in `reading-session.tsx`. Checks: `npm run test:questions` and `npm run check:reading-questions` (real browser, desktop and ~390px).

**Flow:** `Read → Check your understanding → Questions → Review evidence → vocabulary lookup when needed → Questions → Practice explicitly saved meanings`.

### Entry and navigation
- For a passage that has questions, the end-of-passage action is **`Check your understanding →`**. Passages without questions end exactly as before (`Finish reading` / `Continue`).
- There is **no `Finish without questions` and no `Skip questions`**. Questions are not mandatory and are not described as such: the learner leaves with normal Wordly navigation (Home, Reading, Dictionary, My Words, browser navigation). Saved meanings persist independently. There is no completion tracking and no extra `Finish reading` CTA.
- **Reading metadata:** learner-facing estimated reading times (`~N min`) are removed throughout Reading (Home cards, library cards, passage headers). The duration field may remain in the data as internal metadata and must not render.

### Layout
- **Desktop.** Passage on the left, all five questions on the right, each scrolling on its own. No one-question-per-page. A word lookup replaces the questions in the right column while it is open, and the learner returns to where they were.
- **Mobile (~390px).** One state, two panes: `Reading` and `Questions`, switched by a bottom control. Answers and each pane's scroll position survive switching. A lookup opens as a bottom sheet; the tapped word and its sentence are scrolled into the visible area above the sheet.
- **Interaction primitives.** One choice question (True/False/Not Given, multiple choice) and one text question (sentence completion). Choices are a single-choice radio group: one tab stop, arrow keys move and select, Space selects. The text answer is 16px below the desktop breakpoint.

### Answering and checking
- **Answering.** Any order, nothing graded while answering, no score, no minimum. Unanswered counts as needing another look, not as an error. A selected, not-yet-graded option stays **neutral** (never green).
- **First check.** Correct answers are confirmed. Anything else gets a visually prominent **needs-review block** (`Take another look` / `Review the relevant part of the reading, then try again.` / `Review in reading →`). It is amber, **not red**, because nothing has been revealed as wrong. After the check the Questions pane scrolls to the first unresolved question and focuses its review control. It does not switch to Reading, show evidence, or touch any answer.
- **Attempt rule.**
  - Changing an answer lets the learner check again. A now-correct answer is marked correct **without mandatory review**.
  - Changing a still-wrong answer **alone never unlocks the reveal**: the question keeps its needs-review block and the answer stays hidden.
  - Reviewing that question's evidence (`Review in reading`) is what unlocks the reveal. A still-wrong check after the evidence was reviewed reveals the correct answer and one short explanation, and the question is then locked.
  - There is no third attempt, and attempts are never shown as scores.
- **Result states (colour contract).** Neutral = unchecked, ordinary and selected-not-graded (never green). Amber = `Take another look` (answer not revealed; it must not imply which answer is wrong). Green = confirmed correct only (`✓ Correct answer`; a correct typed answer is a green field). Red = a confirmed wrong learner answer **after** reveal: a restrained light-red option or typed-answer field with `× Your answer` (an empty answer shows nothing); never for uncertainty, evidence review, Not Given review or the vocabulary chooser. The correct option is green + `✓ Correct answer`. The whole question card is never red. Vietnamese labels follow the same state colour; Vietnamese translation text stays secondary.
- **Revealed explanation.** A choice question already shows its correct option, so it is not repeated: a concise **`Why?`** block gives the short explanation. A typed (sentence-completion) answer also restates `Answer: …`. Q2 accepts exactly the authored answers (`ran alongside` / `run alongside`), deterministically, with no fuzzy matching.

### Evidence review
- Learner-facing evidence guidance is **paragraph / region level**. The relevant paragraph is marked lightly; **no exact answer sentence is highlighted**, so a support or contradiction question is not solved by the highlight, and a Not Given question (which has no answer sentence) is treated identically.
- Exact evidence spans are stored for authoring and content QA only. They are not shown to the learner.
- The review banner wording is the same for **every True / False / Not Given question** (`Check this part of the reading.` `Is the information in the question actually stated here?`), so it cannot leak which statement is Not Given. Other types say `Reread this part with the question in mind.`
- Evidence review never diagnoses a specific unknown word. `Review in reading` moves focus to the `Evidence review` region; `Back to questions` returns focus to that question's review control.

### Vocabulary
- The existing contextual lookup (`docs/LOOKUP.md`) stays available while reviewing evidence. Saving is explicit and exact-sense.
- Questions never save vocabulary and never create Practice items. Only meanings the learner saves through lookup enter Practice (`Practice N meanings` → the existing Day 0 selection). Day 0 and Day 2 are unchanged.

### Vietnamese
- `Tiếng Việt` on the questions is learner-controlled: prompt, instruction, options, explanation and the result labels, for the same question object. It starts on only if the session language is already VI.
- Vietnamese text is authored in the content (not machine-translated at runtime) and **needs native review**. The passage and the evidence are not translated wholesale; exact-sense vocabulary Vietnamese is unchanged.

### Completion
`Reading complete`, how many questions needed another look, how many meanings were saved. No score. With saved meanings the primary action is `Practice N meanings`; otherwise the learner returns to the Reading library.

Not decided or not built: more passages, dynamic questions or explanations, learner-facing difficulty, analytics, a Review route.

## 8. Selective contextual support (POC)

The `cities-congestion` investigation found substantial chooser friction: of 31 representative content-word encounters only 6 resolved directly and 25 opened the uncertain-sense chooser, most of them not genuinely ambiguous to a human reader. Exhaustive mapping of every content word was **rejected** as manual dictionary curation. The approach under test is **selective authored contextual support**. It is a **proof of concept, not a frozen production rule**.

**What exists.** A passage-level `contextSupport` list (`src/lib/reading/context-support.ts`, data in `src/data/cities-congestion.ts`). Each entry is a pointer: the exact sentence, the word position, a real exact sense id, and a fingerprint of the English source definition the editor validated. On a plain click of that exact encounter, if the referenced sense is still returned by the source with the same definition, the panel shows the normal confident `Meaning here` and Add saves that exact sense through the existing path. Otherwise (no mapping, missing sense, changed definition, a larger-unit target) the existing resolver/chooser runs unchanged. Check: `npm run test:context-support`, plus the browser checks in `check:reading-questions`.

**Rule.** A mapping may bypass the chooser **only when a human editor can confidently validate ONE real exact sense** from the sentence. Genuine ambiguity stays honest and keeps the chooser. UX convenience never overrides semantic honesty.

**Proof cases (the only ones).**
- `attractive` → `mw:attractive:adjective:2` (making driving more appealing; sense 1 is physical appearance).
- `relief` mapping REMOVED (final audit, 2026-11-12): "the relief rarely lasts" fits both `relief:1` (a pleasant feeling someone has when something unpleasant stops) and `relief:2` (the reducing of something unpleasant); no editor can confidently validate one, so it uses the runtime chooser (both senses reachable). It is now a negative control.
- `alternative` → `mw:alternative:noun:1`, reusing the existing short gloss "another choice".
- Negative control: `alongside` has no mapping (several MW senses remain plausible).

**Durable constraints.**
- **Exact sense remains the learning unit.** Support points to a real exact sense; it never creates a fake sense or a parallel saved-meaning model.
- A mapping holds no source definition, canonical form, source/provider or Vietnamese; those stay attached to the exact sense. Short glosses stay **sense-keyed and reusable** (`PRACTICE_GLOSSES`), never per encounter, and never presented as dictionary text.
- **No runtime AI** contextual explanation. Unsupported encounters fall back to the existing flow.
- Question evidence regions and manual content QA may **prioritize which encounters receive author review** (authoring-time QA, never a diagnosis of the learner's vocabulary).
- **Do not map every content word, and do not add mappings without evidence from this POC.**
