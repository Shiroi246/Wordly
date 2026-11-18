# Free beta release preparation — 2026-11-18

Status: prepared locally; NOT deployed or cleared for public launch. The owner has no hosting account/domain yet. Support contact approved by the owner: phuchoanglamlam@gmail.com.

## Implemented

- `WORDLY_PUBLIC_BETA=1` overrides local billing-demo flags: no Plus navigation/account link, old `/plans` links redirect to Reading before page rendering, demo API cannot create orders. Local preview can still use the existing sandbox when the public-beta flag is absent.
- Public beta disables the Anthropic transport, including dictionary AI enrichment and contextual explanation, even if a key was accidentally copied. Existing dictionary meanings, saved exact senses and Practice remain available. AI needs durable shared usage controls before enabling on a public deployment.
- `/help` explains guest/account storage, sync, provider lookups, shared-device cache, manual data requests, beta use and support. It is factual product guidance, not a claim that a complete legal/privacy review is finished. Footer links are available throughout the app.
- `.env.public-beta.example` lists deployment variables without secrets. Never upload `.env.local` or a service-role key. Keep dictionary keys server-only and confirm the dictionary provider's permitted usage before launch.

## Deploy preparation

1. Choose a Next.js-compatible host with server-route support; this app cannot use a static-only export. No hosting subscription, repository push or deployment has been performed.
2. Import an explicitly approved repository revision into the host. This worktree contains substantial uncommitted work; do not assume the remote contains these changes. Commit/push only when the owner requests it.
3. Set the variables from `.env.public-beta.example`. Use a stable HTTPS preview URL first; a custom domain is not required for testing. Build with `npm run build`, run using the host's Next.js runtime (or `npm start` on a Node host).
4. Set Supabase Site URL and exact allowed `/account` redirect URL for that deployment. Configure a verified SMTP sender, then test confirmation and recovery with an address outside the Supabase project team. Do not disable email confirmation to bypass this gate.
5. In Supabase SQL Editor, run `supabase/tests/account_isolation.sql` against the already-migrated project. It tests two owners, anonymous access and stale revisions within a rollback transaction. This has NOT been run live by the agent.
6. Run the checks below on the deployed URL before sharing invitations. Record the URL/date/results here. Only then open a small free beta; no paid offer is enabled.

## Outstanding live gates

- Hosting account, approved code upload/deployment and actual deployment URL.
- SMTP setup; outside-team signup → confirmation → sign-in; reset email → new password → sign-in; expired/used-link feedback.
- Live SQL isolation test, plus two real accounts and a second browser verifying account isolation and synced add/remove/practice updates.
- Deployment journey: Reading → inspect an exact sense → save → My Words → Practice → reload; Dictionary-first and one-meaning Practice; personal passage import; offline/reconnect and failed-sync recovery.
- Public `/plans` inaccessible, no Plus links, billing POST rejected, AI unavailable without paid upstream calls. Help/support links readable at 320px and desktop.
- Provider usage rights/limits, host logging/retention and data-removal procedure reviewed before public launch. Account deletion remains manual; verify ownership, remove cloud/auth records through the provider and explain that browser copies must be cleared separately. Do not promise immediate backup erasure.

## Local verification

`node scripts/public-beta-check.mjs`; account, guest-storage, billing, AI API, Practice and remaining-feature checks; strict semantic target/safety gates; TypeScript, targeted ESLint and production build. Browser tests use isolated fixtures and mocked authentication; they do not establish live SMTP or database security. See the task report for results.

Verified 2026-11-18: all listed local checks passed, including strict target 40/40 and safety 43/43. Built app running in public-beta mode passed `scripts/public-beta.playwright.js`: no Plus links, old plans URL redirects to Reading, billing/AI endpoints blocked, AI button absent, personal-reading import/reload and support-page widths 320/390/1280. Account browser suite passed signup/reset requests, login retry, account switching, import, conflict/backup and logout against mocked Supabase. Guest-storage browser suite passed actual Dictionary save/remove, failed-storage retry, reload and one-meaning Practice; Practice-round browser suite passed round limits, misses and exit behaviour. Normal local mode retained the full billing-demo browser suite. Rendered help page inspected. No live SMTP, live SQL isolation or hosted deployment was tested.

Hosting note: Vercel is an option for Next.js, but its Hobby plan is limited to personal/non-commercial use. Do not assume a commercial Wordly beta qualifies merely because access is free. Select an appropriate plan/host before deployment: https://vercel.com/docs/plans/hobby . No paid plan was purchased.

Official deployment/email references:
- https://nextjs.org/docs/app/getting-started/deploying
- https://supabase.com/docs/guides/auth/auth-smtp
- https://vercel.com/docs/deployments/environments
