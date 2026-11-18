# AI and edge-case audit — 2026-11-17

Scope: user requested another AI review and broad error/case coverage. This is a bounded local audit, not proof that every possible input is correct or production launch approval. No new dependency, deployment or commit.

## Reproduced and repaired

- AI input accepted `art` inside `cart`. Validation now requires a whole lexical boundary, handles Unicode letters/punctuation, rejects partial compounds and invalid offsets.
- Two occurrences of a word in one sentence could share the first answer. UI state is keyed by exact span; server validates that span and tells the provider which whole-target occurrence was selected. Repeated targets without a supplied span are rejected instead of guessed.
- A slow `.txt` read could overwrite newer manual text/title or a later file. Versioned file reads ignore stale results; manual title changes survive; submission is disabled while the active file is loading.
- Practice could advance after localStorage failed. The storage operation now returns success; a failed write keeps Continue available for retry and cannot show false completion or a saved review date.
- Personal reading data accepted duplicate/empty identifiers. Corrupt data is rejected and left untouched.

## AI evaluation and decision

Artifacts are in `benchmarks/ai-audit/`. Case expectations are not sent to the model. Raw responses and prompts are retained; parsing failures are not silently repaired. `scripts/ai-audit.mjs` is offline by default and requires `--live` for paid requests.

The 26-case development set covers POS/polysemy, negation, conditionals, modality, idioms vs literal use, unknown words, repeated occurrences, compounds and embedded instructions. Haiku was run twice per case at successive prompt/payload stages (`baseline.json`, `positioned.json`, `final.json`). These are development experiments, not independent accuracy estimates. Final Haiku still produced a wrong negated definition for `necessarily`, confused the gallery's `charged` with the museum's `did not charge` once, and gave confusing `unless` explanations. Prompt changes alone did not eliminate these failures.

Sonnet was then tested once on each of the same 26 cases (`sonnet.json`). It handled the difficult negation examples better, but 1/26 responses included prose before JSON and was correctly rejected. Other remaining quality issues: the habitual `used` answer did not explicitly name `used to`; the `oversight` response abstained unnecessarily. The original oversight rubric asked for abstention, but the countable phrase **an oversight** supports the mistake sense: this is a rubric problem recorded here rather than changing the frozen expectation to improve a score.

A further 12 cases were written before calling Sonnet and were not used for prompt tuning (`heldout.json`, `heldout-sonnet.json`). All 12 responses parsed and matched the intended broad contextual meaning or appropriate abstention on this agent's qualitative review. This is one run on a small set, not a statistically validated accuracy or a linguist's certification. Definitions can still add incidental detail or miss fine distinctions.

Decision: use `claude-sonnet-5-5` only for optional context explanations. Provider rejected `thinking: disabled` for this model; its response specified `between_tools`, which was tested successfully. Shared transport accepts that explicit mode while its default and dictionary/VI enrichment model remain unchanged. No automatic fallback to a less reliable answer. Invalid output, provider failure and uncertainty remain visible/retryable. AI never supplies a saved sense ID or enters Practice. No cost or latency superiority is claimed.

## Verification

- Production build, TypeScript and targeted ESLint checks passed; diff checked. Existing unrelated working-tree changes were preserved.

- All 24 existing npm `test:*` suites passed, covering lexical lookup, fallback, units, promotion, glosses, Practice, Vietnamese exact sense, Questions, provenance, boundaries and selection.
- Target strict: 0 failures across 40 rows. Semantic safety strict/regressions: 0 violations across 43 rows; the report still lists missing MW fixture coverage. No gold cases weakened.
- Resolver main/holdout remain 5/49 and 2/29 auto-correct, respectively, with 0 auto-wrong. Low automatic coverage is unchanged; uncertainty is not correctness.
- `ai-boundary-check.mjs`: whole-target/offset validation, repeated occurrence, punctuation, invalid response rejection, invented IDs stripped, corrupt reading IDs.
- `ai-api-check.mjs`: missing key, origin/input/body validation, model/mode, no-store, wrong target, malformed/truncated responses, private errors hidden, concurrent and hourly limits, capacity released after failure. Mock transport; zero paid calls.
- `remaining-features-check.mjs`, `practice-session-check.mjs`, `guest-storage-check.mjs`: imports, scheduling, early review, exact-sense storage, bounded rounds/misses, corruption/write failures, preservation of another tab's newer data.
- Real Edge UI, mocked provider/dictionary: `audit-edge-cases.playwright.js` verifies two actual word clicks, stale-answer isolation, delayed file/manual typing race, quota failure and successful retry; `remaining-features.playwright.js` covers paste/file/reload/reopen/remove/Undo, missing ID, AI retry, no auto-save and schedule persistence; `practice-rounds.playwright.js` covers 5+1 rounds, bounded misses, exit and 390px layout. All passed without page errors. A locator timeout in the audit harness was corrected to use the textarea's textbox role, then the suite was rerun successfully.

## Limits still open

- AI semantic correctness is not guaranteed. It remains labelled assistance, separate from source definitions and exact-sense saving.
- API quotas are process-local preview protection, not multi-user production billing/auth controls. No background reminders or cross-device storage.
- Live outage duration, adversarial prompt variants, all browsers and arbitrary external passages are not exhaustively tested. Imported text longer than the supported limits is deliberately rejected.
- No Reading/Context Support content expansion or frozen Day 0/Day 2 redesign was performed.
