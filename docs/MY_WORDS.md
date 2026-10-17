# Wordly — My Words Specification

## Purpose

My Words is the learner's personal library of saved vocabulary meanings.

- Contains only vocabulary meanings the learner explicitly chose to save.
- Wordly never automatically populates My Words from search queries or viewed entries.
- Keep the library clean and scannable as it grows.
- Avoids dashboard noise, vanity analytics, or distracting gamification widgets.

---

## Saved Item Model

A saved item represents an exact, disambiguated meaning:

**word + part of speech + specific meaning (sense)**

Never save merely the headword.

Conceptually, each saved item needs a stable identity and enough information to preserve the selected sense. A minimal record includes:
- `id`: Stable unique identifier
- `word`: English headword
- `partOfSpeech`: Grammatical category (noun, verb, adjective, etc.)
- `meaning`: English definition of that exact sense
- `vietnameseDefinition`: Vietnamese explanation when available
- `dateAdded`: Timestamp when the meaning was saved

Additional learning evidence or organization metadata may be added when supported by product needs; these fields do not prescribe an MVP implementation schema.

**Example:**
- `issue` · noun = a problem or topic being discussed
- `issue` · verb = to officially make something available

These are separate saved items. Any future learning or review state must distinguish the specific senses.

---

## Folders — Future / Optional

Search, folders, and other organization features are not required for MVP. If folders are introduced later, Wordly may use folders rather than "Lists" or "Files".

- **Folder Concepts:**
  - Topic-based (e.g., `Economics`, `Environment`, `Psychology`)
  - Goal-based (e.g., `IELTS Writing Task 2`, `Colloquial Expressions`)
  - Time-based (e.g., `Midterm Prep`, `Week 4`)
- **Relationship:** Many-to-many. A single saved meaning can belong to multiple folders simultaneously without duplicating the underlying vocabulary record.
- **Possible placement:** Folder controls may be placed near the top of My Words:
  - `All Words`
  - `Folders` list / selector
  - `+ New folder`
- **Possible learning integration:** Folders may serve as filtered sources for focused Learn or Practice sessions.

These folder concepts and relationships are future design ideas, not MVP data-model or UI requirements.

---

## Row Anatomy & Familiar Interactions

Rows prioritize fast scanning and direct, one-click actions:

- **Direct headword action:** Clicking the saved headword opens that word/meaning in Dictionary. Do not hide this common action inside a three-dot menu.
- **Optional Unlearned Marker (`★`):** A subtle design hypothesis for marking items that have never entered Learn (see below).
- **Part of Speech:** Clearly labeled alongside the headword (e.g., `substantial · adjective`).
- **Sense Definition:** Concise English definition (with Vietnamese support when VI mode is active).
- **Secondary actions:** Actions such as Remove are less frequent; they may be placed in an overflow menu rather than competing with the headword.

---

## Bulk Selection

Bulk selection is not required for MVP. If My Words supports bulk selection, use familiar checkboxes/tick selection. Do not use multi-state circles or a custom status control for selection.

Possible future bulk actions may include:
- `3 selected`
- `Learn` (starts a session with selected meanings)
- `Add to folder` (assigns selected items to a target folder)
- `Remove` (deletes selected items after confirmation)

These actions and toolbar placement are optional future behavior, not MVP requirements.

---

## Status Cleanliness & Markers

Avoid making vocabulary lists visually heavy or intimidating:

- **No Status Label Clutter:** Do NOT place prominent text labels (`Learning`, `Strong`, `Mastered`) under every row by default.
- **No Complex Icon Systems:** Do NOT construct an elaborate set of colored learning-status badges that require user memorization.
- **Unlearned Marker Hypothesis (`★`):**
  - A simple star (`★`) may be explored as a quiet marker for newly saved items that have not yet been learned.
  - Because stars frequently imply "Favorite" in other web apps, the architecture must not depend on this symbol.
  - Treat it as an interface hypothesis to be validated through usability testing.
- **Internal Status Storage:** If detailed retention state and learning evidence are introduced, keep them from becoming visual clutter on every row.

---

## Guest Storage

Guests should be able to save meanings locally before creating an account. Exact capacity and prompt behavior are future decisions, not MVP acceptance criteria.

- **Possible capacity:** Roughly 5–10 saved meanings may be supported before login is encouraged.
- **Possible sign-in prompt:** A future prompt may use copy such as:
  > **"Keep your words"**  
  > Sign in to keep your saved words and access them on other devices.
- **Persistence Warning:** Clear notification that guest words are stored locally on the current device and browser, and may be lost if browser cache or data is cleared.
- **Restraint:** Do not force login immediately or interrupt the learner repeatedly. Thresholds, exact copy, and reminder behavior remain open.

## Account Storage & Security — Future / Optional

Authentication and cloud persistence are not current priorities. When they are considered later, possible requirements include:

- **Infrastructure:** Supabase Auth and Supabase Database.
- **Authentication Providers:** Google authentication, with email/password support where practical.
- **Seamless Migration:** Local guest saved meanings automatically sync to the user's account upon their first sign-in.
- **Security:** Protect each learner's vocabulary, folders, and learning records from access by other users.

These are future infrastructure considerations, not MVP implementation requirements.