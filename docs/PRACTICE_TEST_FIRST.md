# Test-first Practice — local evaluation

User-approved direction (2026-11-19): multiple choice without an “I don't know” option → whole-round results x/y → explain in own words OR give an illustrative example → AI formative feedback. Implemented as a separate trial, linked from Practice when enabled. The existing main Practice and Reading Day 0 remain available while this trial is evaluated.

## Enable locally

Set `NEXT_PUBLIC_WORDLY_TEST_FIRST=1`, `WORDLY_PRACTICE_AI=1`, `WORDLY_PRACTICE_MODEL` to an available Anthropic model id, and `ANTHROPIC_API_KEY` in the local server environment. Restart `next dev`. `WORDLY_PUBLIC_BETA` must not be `1`. Open `/practice/test-first`. Never put the API key in a NEXT_PUBLIC variable.

The API deliberately rejects Vercel, production builds and public-beta mode. It is not ready for public paid requests: shared authenticated quotas, provider cost checks and semantic evaluation are deployment gates. A per-process hourly cap and concurrency bound only protect local experiments. No dependency or secret is committed.

## Behavior

Research follow-up: `docs/PRACTICE_LEARNING_RESEARCH.md` records sources and limits. The explanation step encourages a different example and offers a saved-meaning reference, recording helped attempts in session memory. Completion offers one optional additional recall pass (previous answers/help cleared), then a link to the existing scheduled Practice. No AI result changes review dates.

- One to five explicitly saved meanings per round; prefer due items, then needs-another-look and new items. Further rounds exclude completed ids during the visit. Reload starts a fresh visit.
- Three AI-authored distractors and a new example, with the saved source definition inserted verbatim as the answer. The server never lets AI replace the correct sense/definition. A failed question aborts preparation honestly; there are no fabricated fallback questions.
- Generated examples/distractors are experimental: structural validation is NOT semantic validation. Semantically equivalent distractors or a mismatched example remain a risk until human evaluation. Do not roll out this trial on the strength of the offline checks alone.
- Native radio controls; answer required; answers can be revised before final submission; correctness revealed only at end of quiz. Results show each choice, correct definition and example, plus original source attribution.
- Each meaning then accepts an explanation or a clear example in simple English. AI verdicts: correct, almost, different-meaning, unclear. Unclear is not a wrong answer. Revision is optional; failures preserve text and allow retry or completion without AI feedback.
- Provider receives only the bounded exact-meaning fields and submitted text, never account identity or learning history. Requests/output are not logged by this feature. Local answer text and feedback disappear on navigation/reload. Provider retention is governed by the API account's terms.
- This trial never modifies saved meanings, provenance, mastery claims, or the review schedule, even for a correct AI verdict. Quiz scores are recognition evidence only. Existing due-date scheduling continues through normal Practice.

## Evaluation before rollout

Build a human-labelled, held-out set covering paraphrases, illustrative examples without the target word, vague examples, alternate senses, spelling/grammar errors, copied definitions and prompt-injection attempts. Compare false acceptance, false rejection, unclear cases and repeated-run consistency; inspect distractor ambiguity separately. Do not use model self-confidence as proof. The implementation has no validated accuracy percentage and no live AI evaluation yet.

Run `node scripts/test-first-check.mjs` for contract/gating tests; `scripts/test-first.playwright.js` exercises UI with explicitly mocked provider responses. These checks do not establish model accuracy.

Verified 2026-11-19: contract tests, TypeScript, focused ESLint, production build, `bench:target:strict`, and `bench:safety:regressions` passed. Edge browser checks passed for a single saved meaning, five then one, cancellation, required answers, result scoring, unclear feedback/revision, provider failure/retry, unchanged storage and empty library. Feedback UI was inspected at 390px and checked for overflow at 390px/1280px. Provider responses in browser checks were mocked; no live grading accuracy claim is made.
