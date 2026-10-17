# Wordly — My Words Specification

## Purpose

My Words is the learner's personal vocabulary library and organization center.

- Contains only vocabulary meanings the learner explicitly chose to save.
- Wordly never automatically populates My Words from search queries or viewed entries.
- Designed to remain clean, fast, and effortless whether a learner has 10, 100, or 500+ saved items.
- Avoids dashboard noise, vanity analytics, or distracting gamification widgets.

---

## Saved Item Model

A saved item represents an exact, disambiguated meaning:

**word + part of speech + specific meaning (sense)**

Never save merely the headword.

Each item possesses a stable unique identifier and stores:
- `id`: Stable unique identifier
- `word`: English headword
- `partOfSpeech`: Grammatical category (noun, verb, adjective, etc.)
- `meaning`: English definition of that exact sense
- `vietnameseDefinition`: Vietnamese explanation when available
- `dateAdded`: Timestamp when the meaning was saved
- `folderIds`: Array of associated folder IDs (many-to-many relationship)
- `learningState`: Internal evidence and retention metadata

**Example:**
- `issue` · noun = a problem or topic being discussed
- `issue` · verb = to officially make something available

These represent two independent records with separate learning evidence and review schedules.

---

## Folders

Wordly organizes vocabulary using **Folders** (not "Lists" or "Files").

- **Folder Concepts:**
  - Topic-based (e.g., `Economics`, `Environment`, `Psychology`)
  - Goal-based (e.g., `IELTS Writing Task 2`, `Colloquial Expressions`)
  - Time-based (e.g., `Midterm Prep`, `Week 4`)
- **Relationship:** Many-to-many. A single saved meaning can belong to multiple folders simultaneously without duplicating the underlying vocabulary record.
- **Placement:** Folder controls are placed near the top of My Words:
  - `All Words`
  - `Folders` list / selector
  - `+ New folder`
- **Rule:** Never bury folder management controls at the bottom of a long list of words.
- **Learning Integration:** Folders can serve as filtered sources to launch focused Learn or Practice sessions.

---

## Row Anatomy & Familiar Interactions

Rows prioritize fast scanning and direct, one-click actions:

- **Standard Checkbox:** Toggles item selection for bulk operations.
- **Optional Unlearned Marker (`★`):** A subtle design hypothesis for marking items that have never entered Learn (see below).
- **Clickable Headword:** Clicking the word (e.g., `substantial`) immediately opens the Dictionary on that word and highlights the saved sense.
  - **Rule:** Never require a nested menu or extra click (`••• → View in Dictionary`) when clicking the word can accomplish it directly.
- **Part of Speech:** Clearly labeled alongside the headword (e.g., `substantial · adjective`).
- **Sense Definition:** Concise English definition (with Vietnamese support when VI mode is active).
- **Secondary Actions:** Direct `Remove` action.

---

## Bulk Selection

Standard checkboxes provide efficient multi-item management:

- Checking items reveals a floating or top contextual action bar:
  - `3 selected`
  - `Learn` (starts a session with selected words)
  - `Add to folder` (assigns selected items to a target folder)
  - `Remove` (deletes selected items after confirmation)
- Operates reliably whether managing 5 words or 50 words at once.

---

## Status Cleanliness & Markers

Avoid making vocabulary lists visually heavy or intimidating:

- **No Status Label Clutter:** Do NOT place prominent text labels (`Learning`, `Strong`, `Mastered`) under every row by default.
- **No Complex Icon Systems:** Do NOT construct an elaborate set of colored learning-status badges that require user memorization.
- **Unlearned Marker Hypothesis (`★`):**
  - A simple star (`★`) may be explored as a quiet marker for newly saved items that have not yet been learned.
  - Because stars frequently imply "Favorite" in other web apps, the architecture must not depend on this symbol.
  - Treat it as an interface hypothesis to be validated through usability testing.
- **Internal Status Storage:** Detailed retention state and learning evidence are preserved internally and surfaced in item details or active learning sessions, not as visual clutter on every row.

---

## Guest Storage

Visitors can save vocabulary locally in the browser before creating an account.

- **Capacity:** Supports local guest storage of approximately 5–10 saved meanings.
- **Sign-in Prompt:** Triggers after approximately 5 saved items, offering:
  > **"Keep your words"**  
  > Sign in to keep your saved words and access them on other devices.
- **Persistence Warning:** Clear notification that guest words are stored locally on the current device and browser, and may be lost if browser cache or data is cleared.
- **Restraint:** If dismissed, allow a quiet reminder around 10 saved items. Never interrupt the learner repeatedly.

---

## Account Storage & Security

When cloud authentication and persistence are integrated:

- **Infrastructure:** Supabase Auth and Supabase Database.
- **Authentication Providers:** Google authentication, with email/password support where practical.
- **Seamless Migration:** Local guest saved meanings automatically sync to the user's account upon their first sign-in.
- **Security:** Strict Supabase Row Level Security (RLS) ensures that every learner has exclusive, private access to their own vocabulary, folders, and learning records.