# Local MVP extension — 2026-11-17

User scope: finish contextual explanations, external passages and automatic review scheduling after the short Practice rounds. No new dependencies or accounts.

## Personal Reading

Reading library → Your readings → Add a passage. Paste plain text or open `.txt`, then Save and read. Up to 30,000 characters per passage, title 120 characters, 20 passages per browser. Data lives in `wordly_personal_passages`; no server upload, URL fetching, PDF parsing, cross-device sync or generated comprehension questions. Rendering uses React text, not HTML. Invalid/unreadable stored data is not overwritten. Failed writes preserve the form text. Imported passages reuse the existing Reading session, target selection, dictionary lookup, explicit exact-sense save and Day 0.

Personal readings can be removed from the library, with Undo available while that library view remains open. Removing a passage does not remove previously saved meanings.

## Context explanation

Unresolved, missing-entry and derived-form lookup panels offer **Explain in context**. One user request sends target + current sentence + exact selection offsets to `/api/context-explanation`, through the existing server-side Anthropic transport. The server validates whole-target boundaries and sends the selected occurrence ordinal to the model. The UI explains sentence transmission beforehand. Source-resolved/authored definitions retain their normal display. Long sentences over 2,500 characters return a useful validation error. Context explanations use `claude-sonnet-5-5` with `between_tools`; dictionary/VI enrichment retains its existing model and transport defaults. See `AI_AND_EDGE_AUDIT_2026-11-17.md` for comparison evidence and remaining failures.

The answer is explicitly AI reading assistance, not a source definition or confirmed exact sense. It cannot promote a target, supply a saveable sense ID, overwrite a definition, translate into the saved Vietnamese sense, or enter Practice. Existing dictionary definitions and their Add buttons remain separate. Output structure, target identity and length are validated, which does **not** prove semantic accuracy. Ambiguous cases can return `More context needed`; outages and malformed responses remain retryable. New selections reset the component and cancel stale requests.

Local preview protections: bounded body size, same-origin browser check, no response caching, no key exposure, existing upstream timeout, max three concurrent calls and sixty calls per hour per process. This is not a production distributed quota or authentication system. No deployment was performed. Before a public launch, the AI endpoint needs appropriate shared usage controls and independent semantic evaluation.

## Basic review schedule

Main Practice now chooses new/legacy-unscheduled meanings and reviews whose stored timestamp is due. Successful eligible retrieval schedules 2, then 4, 7, 14 and 30 days; a miss/reveal schedules one day and resets the interval step. These are initial product defaults, not an individualized scientific optimum. Early extra practice cannot extend a future due date. Weak self-confirmation of a new meaning still does not count as successful retrieval. Review dates describe practice timing, never mastery.

Fields on the same exact saved meaning: `reviewDueAt`, `lastReviewedAt`, `reviewStep`. Existing learning flags and source provenance are preserved. Main Practice shows the next review when nothing is due, with optional Extra practice. My Words routes to the schedule when nothing is ready. Due labels refresh each minute and when the window regains focus. Rounds still cap at five meanings; completed-round IDs do not repeat during continuation. Existing Day 0/Day 2 task construction is unchanged; scheduling starts from main Practice results, not merely reading or saving.

No push/email reminder or background notification: the app displays due reviews when visited. Data remains local to the browser. A reload/exit resets in-memory round order but preserves dates and completed answers.

## Verification

- `node scripts/remaining-features-check.mjs`: input boundaries, imported data, explanation target identity and response bounds, due-date transitions, early review, misses and actual storage date/number patches.
- `scripts/remaining-features.playwright.js`: real UI input for paste, `.txt`, refresh/reopen, missing reading, explanation failure/retry, separate AI/save paths, stale explanation isolation, due-only Practice and persisted next date; mobile 390px. Dictionary/AI responses are mocked in this UI suite; it is not an AI correctness benchmark.
- Live calls exposed extra details and a possibility-to-certainty paraphrase. The final prompt asks for a short meaning fragment (maximum 15 words), avoiding a full sentence paraphrase. Five direct-provider smoke cases with that prompt preserve the contribution of simply/bear/contribute and abstain for ambiguous bank. Pollution still gives a broader definition mentioning air/water/land; this remains a quality limitation. Captures: `benchmarks/explanation-experiment/runtime-smoke.json` and `runtime-fragments.json`. These are small non-independent smoke reviews, not accuracy measurements. Labels and separation from source/save semantics remain essential.
- Existing target/safety/provenance, Reading questions and Practice gates are retained. No benchmark gold cases weakened.
