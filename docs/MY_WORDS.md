# Wordly — My Words Specification

## Purpose

My Words is the learner's personal vocabulary bank of specific meanings they explicitly chose to save.

- Save and display exact meanings, not generic headwords.
- Keep the library clean and scannable as it grows.
- Connect Dictionary discoveries to short Practice sessions.
- Avoid dashboard noise, vanity analytics, and distracting gamification.

## Saved Item Model

A saved item represents an exact, disambiguated meaning:

**word + part of speech + specific meaning (sense)**

Never save merely the headword. Meanings that share a headword remain separate saved items with stable identities.

A conceptual minimal record includes:

- `id`: Stable unique identifier for the saved sense
- `word`: English headword
- `partOfSpeech`: Grammatical category
- `meaning`: English definition of the exact sense
- `vietnameseDefinition`: Vietnamese support when available
- `dateAdded`: Timestamp when the meaning was saved

Learning evidence, topic/difficulty metadata, or lightweight organization may be added when supported by product needs. This description does not prescribe an MVP implementation schema.

## Core Interactions

- **Empty state:** `Go to Reading` opens `/reading`, where learners can encounter and intentionally save meanings. Dictionary remains available through navigation.

- **Dictionary continuity:** Clicking a saved headword opens the corresponding Dictionary word and exact meaning. Do not hide this primary navigation action in an overflow menu.
- **Quick Practice:** The learner can start a short Practice session from their saved meanings without manually selecting words.
- **Practice selected:** When meaning selection is available, offer **Practice selected** as a clear primary action for the selection. Also allow quick practice without manual selection.
- **Selection pattern:** If bulk selection is offered, use familiar checkboxes/tick selection. Do not use multi-state circles or custom status controls as selection controls.
- **Sense clarity:** Show the part of speech and concise definition so the learner can distinguish meanings under the same headword.
- **Secondary actions:** Actions such as Remove must not obscure direct Dictionary navigation.

## Practice Connection

Practice uses saved meanings as its vocabulary source. It should be possible to start without selecting items and, when selection is available, to practice selected meanings.

A session may mix several saved meanings and short exercise types. One saved meaning must still support a useful session; more meanings can make the session richer. My Words does not need to prescribe exercise order or require every saved meaning to complete every exercise.

## Topic, Difficulty, and Organization — Future / Optional

Over time, My Words may help learners see useful topic and difficulty relationships across saved meanings. Topic and difficulty are distinct dimensions; a topic such as Environment may contain meanings at Foundation, Intermediate, and Advanced levels. Learners should not have to complete lower difficulty levels before accessing higher ones.

Search within saved vocabulary, lightweight organization, and filters may be added when useful. Avoid complex folder systems or organizational work that does not directly help learners practice or use vocabulary.

If folders or collections are introduced later, they should organize saved meanings rather than create a disconnected vocabulary source. Their data model and interface are future decisions, not MVP requirements.

## Learning Evidence and Status

Evidence such as recognition, recall, word recall from meaning, contextual use, exercise outcomes, and repeated difficulty may gradually inform what Practice presents again.

- Keep detailed learning evidence mostly behind the scenes.
- Do not add complex mastery labels under every saved meaning.
- Do not imply mastery from a single action or short session.
- Avoid elaborate status icons or badges that learners must memorize.

Detailed evidence storage, scheduling, and spaced repetition are future capabilities; they are not prerequisites for a useful MVP vocabulary bank.

## Guest Storage and Accounts

Learners should be able to save meanings locally and get value from My Words without an account. Exact guest capacity and sign-in prompt behavior remain open.

Local saves are confirmed only after browser storage accepts the write. If storage is blocked, full, or contains unreadable data, show an error and do not overwrite it with an empty list. Reading must not mark a failed save as added or include it in that session's Practice. Existing valid saved items keep their exact-sense ids and fields. Regression check: `node scripts/guest-storage-check.mjs`; browser check: `scripts/guest-storage.playwright.js` through the installed Playwright CLI against a local dev server in an isolated browser session.

Authentication, cloud storage, cross-device sync, and guest-data migration are future infrastructure considerations, not MVP requirements.
