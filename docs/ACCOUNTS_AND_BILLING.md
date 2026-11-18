# Accounts and billing — implementation brief

Current follow-up (2026-11-18): the user ran the account migration, configured redirect URLs and confirmed cross-browser sign-in/saved-meaning sync. The authenticated UI reported successful sync; anonymous table access returned permission denied rather than table missing. The original setup-pending notes below are historical, not a request to repeat those steps. The live SQL isolation script and general-user SMTP flow remain unverified. The user has no own receiving bank account, so real checkout remains blocked on merchant setup. A separately labelled local billing sandbox is now implemented under explicit user authorization; see `BILLING_DEMO.md`.

Status updated 2026-11-18: the user authorized implementation and supplied public Supabase project configuration. Email/password sign-up, sign-in, confirmation resend, password recovery, sign-out and revision-checked learning synchronization are implemented locally. Live database setup and end-to-end email verification remain incomplete. Payment integration, paid entitlement and prices are not implemented.

User clarification: Vietnam first, VND and QR/bank transfer; no existing auth/database/payment service. Recommended providers: Supabase Auth/Postgres (consistent with TECH_STACK) and payOS payment links/webhooks. Proposed initial paid product: fixed 30-day access, renewed by a new purchase, without automatic debits. Provider accounts, production email delivery, exact price and allowances still require setup/decisions. Do not claim a connected service or live checkout yet.

## Current implementation constraints

### Implemented account slice (2026-11-18)

- `/account` and navigation links. Uses the official `@supabase/supabase-js` browser SDK; no custom password/session code. Browser session controls presentation, not authorization. Every sync verifies the token with Auth, then pins all database requests to that token to prevent account switching from changing the owner of an in-flight write. Supabase RLS/RPC enforce data access; no server route trusts browser user metadata.
- Existing guest storage is unchanged. Signed-in data lives in a separate `wordly_account:<user-id>` cache. Root content remounts on account changes, including Practice state. A late dictionary enrichment cannot patch the next account.
- Explicit guest import, exact IDs/provenance retained, account records win duplicates. No silent import on sign-in. The 20 personal-reading limit remains; account snapshots are bounded at 5,000 saved meanings and approximately 2 MB. These are technical limits, not paid quotas.
- Automatic sync on sign-in, local changes, returning to the tab and reconnecting; manual retry on Account. Local success and cloud acknowledgement have different states. Remote compare-and-swap revisions protect independent devices and propagate deletions. Changed data during an upload stays pending; lost acknowledgements can be reconciled by content, independent of JSON object key ordering.
- Concurrent edits cause an explicit conflict. The user downloads the local copy before choosing the cloud copy; an additional recovery copy is saved locally before replacement. There is no automatic merge of conflicting edits or backup-import UI yet. Same-browser simultaneous localStorage read/modify/write across tabs is not a transactional store; rapid simultaneous edits are a remaining limitation.
- Auth and database requests have a 15-second fetch timeout. Shared-device users should sign out; private caches remain on that browser for retry, rather than being represented as encrypted storage.

### Required external setup

1. Run `supabase/migrations/20261118_accounts.sql` in this project's SQL Editor. It creates the RLS-protected table and an owner-bound compare-and-swap RPC. Public keys cannot execute DDL. The last live check returned PGRST205 (table missing).
2. Under Authentication → URL Configuration, allow the actual local callback URL `http://localhost:3001/account` (and `http://localhost:3000/account` if using that port). Set the production Site URL/redirect after deployment; do not use a broad production wildcard.
3. For ordinary users' confirmation/reset emails, configure custom SMTP. Supabase's default mail service only sends to project-team addresses. Do not disable confirmation to work around email delivery.
4. Verify real signup/confirmation/reset and cross-device data with test accounts. `supabase/tests/account_isolation.sql` supplies a transactional two-owner/anon/CAS test that rolls back its fixtures; it has not been run on the live project yet.

### Verification performed

- `scripts/account-check.mjs`: validation, exact-sense import/idempotence, A/B/guest cache isolation, corrupt/quota errors, stale-revision conflicts, lost acknowledgement with reordered JSON keys, mid-flight edits, account changes, offline failure and deletion propagation.
- `scripts/account.playwright.js`: real Edge UI with mocked Supabase responses; signup, reset request, failed sign-in/retry, session reload, intentional import, A/B switching, logout, backup/conflict choice and 390px width. These tests do not establish live email delivery or database policy correctness.
- Guest-storage, remaining-features unit checks, Practice scenarios, provenance and strict target/safety regression gates remain green. TypeScript, targeted lint and production build are checked for the change.
- Production dependency audit reports zero advisories. The broader npm install audit also reports existing development-tool advisories; no broad dependency auto-fix was applied.

The following original constraints explain the pre-account baseline:

- Saved exact senses and review dates live in `wordly_saved_words`; personal passages live in `wordly_personal_passages`. There is no remote account store.
- Existing guest mutations are synchronous and report local write success. Cloud sync must report its own status; local success must never be described as cloud success.
- The current AI request quota is process-wide. Paid usage requires durable, atomic per-user usage accounting before enabling checkout.
- Keep both Reading-first and Dictionary-first journeys, exact-sense identity/provenance and existing Practice behaviour.

## Proposed product boundary (not yet priced)

Guest: useful Reading, Dictionary and local Practice without compulsory sign-in.

Free account: save/sync exact meanings and review progress across devices, with a bounded allowance of AI explanations and personal readings. Basic access to previously saved learning data remains available after a paid plan expires.

Paid account: higher, explicit AI and personal-reading allowances. Do not advertise unlimited AI, improved semantic correctness, guaranteed IELTS results, or unfinished premium content. Initial prices, period, quota and renewal policy must be agreed before checkout is enabled. No arbitrary paywall added to the current application yet.

## Account implementation

Supabase Auth/Postgres is the existing technical-document direction. Confirm any existing service before choosing a new project. Use maintained authentication SDKs and server-verified identity, not home-built password/session handling. Packages are not installed in this preparation step.

- Start with verified email sign-in; Google is optional and requires OAuth configuration.
- Database rows belong to the authenticated user; enforce row-level security. Administrative keys never reach the browser.
- Import guest data only after the learner explicitly chooses to copy this browser's data to the signed-in account. Shared browsers must not silently merge another person's history.
- Import by exact sense ID, never by spelling alone; retain source attribution, surface form and sense origin. Existing remote records win conflicts on initial import; leave the local copy intact and report the outcome. Imports are idempotent and retryable.
- Separate caches by account identity. On logout/account switch, remove in-memory/private account views and pending writes; never replay account A's queue as account B. The original guest store remains separate.
- Later device edits need revisions and deletion markers to prevent lost updates or deleted meanings reappearing. Handle offline writes and conflicts explicitly before claiming cross-device synchronization works.
- Required states: verification pending, expired link, invalid callback, logged out, session expired, network error, syncing, sync failed, retry.

## Billing implementation

Choose the gateway after confirming market and merchant availability. For Vietnam-first, investigate payOS QR payments for a fixed access period with an explicit renewal purchase. Do not describe QR payments as automatic recurring billing. International recurring subscriptions need a suitable provider available to the merchant.

- Server owns product identifiers, price, currency, duration and entitlement rules. A client-supplied amount or `isPro` flag never grants access.
- A server-created pending order belongs to one verified account. Return URLs display status only; they cannot activate access.
- Verify webhook authenticity, provider/order identity, amount and currency against the stored order. Handle duplicate and out-of-order delivery atomically. One payment must never grant two periods.
- Grant access only on confirmed payment. Persist an auditable payment event and access expiry. Reconcile pending orders when provider callbacks are delayed.
- Define cancellation, expired checkout, failure, refunds/revocation and renewal behaviour. Previously saved vocabulary is not deleted when entitlement ends.
- Enforce paid capabilities and quotas at the server boundary; hiding a button is not enforcement. Reserve usage atomically and settle or release on failure; clarify whether an uncertain AI answer consumes quota.
- Use test transactions first. Enable live charges only after real provider configuration, webhook verification, pricing and customer terms are ready.

## Acceptance checks before paid access

1. Login/logout, expired links, safe callback destinations and session refresh.
2. Two-account isolation at the database and API, including forged owner IDs.
3. Guest import twice, two senses of one word, missing fields, corrupt local data and failed upload without data loss.
4. Two devices, offline retries, edit/delete conflicts and account switch during pending requests.
5. Forged return URL, invalid webhook signature, wrong amount/currency, duplicate webhook, replay and event reordering.
6. Success, cancellation, timeout, expiry, refund and renewal; no access before confirmed payment.
7. Concurrent AI requests at quota boundary, provider failure and server restart; no browser-side quota bypass.
8. Existing semantic gates, Practice rounds and guest journeys stay green.

## External setup still needed

Market/renewal preference; existing auth/database/payment provider, if any; project and merchant setup; deployment origin and callback URLs; verified mail sender; test credentials supplied through local environment configuration, never chat. Prices and allowances are proposals until the user approves them.

Official references reviewed 2026-11-17:
- https://supabase.com/docs/guides/auth/server-side
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://payos.vn/docs/api/
- https://payos.vn/docs/du-lieu-tra-ve/webhook/
