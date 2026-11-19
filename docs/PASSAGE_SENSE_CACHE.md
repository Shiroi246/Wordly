# Passage-specific AI sense suggestions — current state (2026-11-19)

Explicitly requested: reuse AI-selected dictionary meanings in every existing Reading passage and in personal imports. Release preparation: live quota migration and production environment configured on 2026-11-19; deployment verification follows.

## Existing readings

All four existing passages carry source-backed, reviewed authoring artifacts. Opening these readings never calls the new selection endpoint. The generator makes two selections with opposite candidate orders; agreement is not proof of accuracy. Review rejected questionable agreements and preserves their original output and reasons in `benchmarks/grounded-sense/*-audit.json`.

| Passage | Token occurrences | Retained suggestions |
|---|---:|---:|
| urban-transport | 190 | 131 |
| urban-heat | 267 | 173 |
| ai-and-learning | 282 | 182 |
| cities-congestion | 524 | 299 |

These are occurrence counts, not accuracy scores. There are 785 stored suggestions; deterministic/authored meanings remain separate and take precedence. Runtime target, idiom and freshness checks can suppress additional suggestions. Twenty-four agreed occurrences were rejected in review, including infrastructure pressure as mental stress, a nonhuman subject mapped to a person, and documented unresolved relief/alongside cases. Three authoring responses remained truncated after a bounded retry; they are not published as meanings. Missing or ambiguous senses remain available through the existing dictionary flow.

Generate a passage explicitly with `node scripts/generate-passage-senses.mjs --passage urban-heat --generate`; omit `--generate` for a dry run. `--retry-errors` retries transport/truncation errors only, preserving the original failure record. Maximum 1,200 calls per invocation, at most twice the number of encounters, three workers and a 60-second authoring timeout. Never runs at build time or on page visits. Existing model/prompt/source audits must not be silently reused when changing the authoring configuration; intentionally start a new audit for that work. No new Reading content/questions were added.

## Personal imports

Paste text or import `.txt` using the existing flow. In the saved reading, turn on **Suggest meanings in context**. This is optional because the selected word and surrounding text are sent to the AI provider. Old imports use the same control; no re-import is needed.

- On an unresolved plain-word click, the app checks that the target/idiom decision is complete, then asks `/api/passage-sense` once if this occurrence/source inventory is not already checked.
- The server retrieves dictionary source data itself, with enrichment disabled so each check has at most two model selection calls. The model cannot choose caller-supplied definitions or invent a sense ID.
- Results, including abstentions, merge into the latest personal-passage record. Guests use browser storage in development; signed-in records use the existing account data and revision-checked sync. No separate onboarding/account persistence system was introduced.
- Exact occurrence anchors distinguish repeated sentences across or within paragraphs. The request includes the selected sentence's validated character offset in its context. Long paragraphs send a bounded surrounding excerpt (up to 4,000 characters), not the entire imported text. Sentences remain bounded at 2,500 characters.
- Cache invalidates on passage/source inventory changes. Repeated visits/reloads do not recheck unchanged results. Model/network errors are not stored as uncertainty; a visible retry is available.
- Switching accounts (including A → B → A), deleting the passage or disabling suggestions while a request is in flight prevents the late result from writing into the wrong data. Writes merge against fresh storage, so simultaneous checks do not overwrite each other.
- At most 1,000 checked occurrences per personal passage; the existing account storage payload limit also applies. Failed persistence is reported, not claimed as saved.
- No meaning is automatically added to My Words. Explicit Add preserves source ID/definition and `ai-selected` provenance; Practice retains conservative saved-meaning wording and unchanged scheduling.

## Public rollout

The new endpoint is OFF unless `WORDLY_PASSAGE_SENSES=1` and both `ANTHROPIC_API_KEY` and `MERRIAM_WEBSTER_API_KEY` are configured on the server. It is a separate, explicit opt-in from the unchanged public-beta block on AI explanations/practice/enrichment.

Before enabling it online:

1. Run `supabase/migrations/20261119_passage_sense_budget.sql` in the existing Supabase project's SQL Editor. It creates an atomic shared budget: 30 checks per authenticated account per UTC day, 500 checks total per UTC day. At most two selection calls per check; failed requests consume their reservation too. The function derives ownership from `auth.uid()` and grants no direct table access.
2. Set the server keys/flag above in Vercel and deploy this code. Existing Supabase URL/publishable-key configuration is reused; no service-role key is required.
3. Verify authenticated checks and quota enforcement against the live project before inviting public use. Local tests mock these services; the migration was applied to the Wordly project and supabase/tests/passage_sense_budget.sql passed live (privileges, account/global limits and rollback of rejected reservations). Authenticated HTTP end-to-end verification remains a separate gate.

Public requests require verified Supabase authentication plus a successful shared-budget reservation before any dictionary/model work. Missing migration, unavailable quota or missing keys fails closed; dictionary lookup and cached meanings still work. Hostname alone cannot bypass authentication in production. Anonymous preview is limited to non-production localhost, 60 checks/hour, and the explicit feature flag. A bounded five-minute, identity-scoped server cache and in-flight coalescing avoid immediate duplicate calls; durable reuse is in the passage record. Users of different accounts do not share private sentence caches. Operational quota rows contain only account identifier/day/count, not passage text.

## Validation

- Production build and targeted ESLint pass. Production Edge checks at 1280px opened a real word in each of the four built-in readings and displayed its stored suggestion with zero selection POSTs. With new AI checks disabled, an imported passage also reused its stored city-government meaning after reload with zero selection POSTs.
- `node scripts/passage-cache-check.mjs`: every published artifact points to a current passage occurrence and exact dictionary ID/definition/inventory.
- `node scripts/personal-sense-check.mjs`: cache persistence, abstention, stale content, corrupt data, account epoch changes, guest isolation, sync dirty state, repeated-sentence anchors and offsets.
- `node scripts/passage-sense-route-check.mjs`: opt-in/config, origin/body bounds, occurrence checks, two-call limit without enrichment, source-backed response, repeat cache, production authentication, quota rejection before model calls and account isolation. Auth/quota/provider are mocked in this suite.
- Target contract 40/40 and semantic-safety regressions 43/43; deterministic main and holdout outputs unchanged. Existing Questions are untouched.
- Live Edge development browser: imported a real `.txt` through the file input. No selection request before opt-in. In “The cities invested in new buses…”, the model selected `mw:city:noun:3` (city government), distinct from the physical-place sense in urban-transport. Saved to the passage, reused after reload with zero selection POSTs, and explicit Add preserved the exact source ID in My Words. A second-sentence lookup verified character offset 73 and persisted a separate occurrence anchor. Reuse and layout checked at 390/320px; 320px screenshot visually inspected. Existing favicon 404 is unrelated.
- The earlier 29/29 model holdout result is a small evaluation, not universal accuracy. Runtime imported suggestions do not receive the manual rejection pass used for shipped content; they are labelled suggestions and can still be wrong.
