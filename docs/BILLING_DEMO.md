# Billing demo — 2026-11-18

## Scope and product state

The user authorized building a Plus plan, allowances and simulated checkout while merchant-bank setup is unresolved. This is a reviewable sandbox, not a commercial launch or a production billing foundation. Existing words, Practice, personal readings, cloud learning data and real AI quotas are untouched.

Entry: **Plus** in the shared desktop/mobile header, Account → **Explore Plus · payment demo**, or `/plans`. Anyone can view the comparison. Signed-in users can test checkout with their own isolated demo state. The comparison appears first with aligned actions; a short Vietnamese next-step hint follows it, with the full walkthrough available under “How to try”. Allowance controls are grouped by AI/readings, while simulated AI errors live in “Other test controls”. Creating/resuming an order moves focus to checkout; simulated success moves focus to the allowance controls. Background refresh does not move focus. No new package or migration is needed for this sandbox.

Illustrative values only, deliberately labelled on the page:

| Item | Free demo | Plus demo |
| --- | --- | --- |
| Price | 0 VND | 79,000 VND / 30 days |
| Successful AI examples | 3/day | 30/day |
| Reading counter | 3 | 20 |

These are not approved retail prices, real feature limits, or evidence of profitability. There is no claim that 79,000 VND covers actual model/hosting/payment costs. Cost measurement and a commercial decision are still required. Existing real personal-reading capacity remains 20 regardless of this demo, and real AI explanation protections are unchanged.

## Behaviour

- Checkout creates a server-owned, owner-bound pending demo order with fixed amount/currency and a ten-minute deadline. Buttons simulate success, cancellation, failure and timeout. There is no bank/QR form, payOS request, real money transfer, automatic debit or payment webhook.
- Success grants 30 days of **demo-only** Plus from the simulated payment time. Duplicate creation returns the existing pending order. Repeated successful/refund actions do not grant/revoke twice. Closed/expired orders cannot later become paid.
- Renewal is supported after the current demo period ends, not an early recurring subscription. Refunding an old order does not revoke a newer period. Refunds are entirely simulated.
- Allowance operations are synchronous on the server, isolated by verified owner. Successful example explanations count; simulated AI failures do not. Daily usage resets at midnight in Vietnam. No real AI call is sent.
- Reading controls change only an integer demo counter. Downgrade retains that counter even above the Free limit, while additions are blocked. Removing counter items remains possible. These buttons do not create/delete actual passages.
- State refreshes on entering/returning to the page and every 30 seconds. Request timeout and retry are visible. Reset clears only the caller's demo state.

## Isolation and limits

`WORDLY_BILLING_DEMO=1` enables server simulation only for loopback request URLs. It is enabled in the ignored local `.env.local`; default is off. Off/public-host POST returns 404, GET returns `enabled: false`. Enabling this flag is not approval to launch any live paid feature.

The API validates bearer tokens against Supabase Auth for every request; IDs and prices supplied by the client are rejected. Mutations require same-origin requests, a bounded body and an allowlisted action. Responses are no-store. A return URL such as `?paid=true` grants nothing. The simulator never writes a real subscription, user metadata, account learning storage or Supabase billing table.

State is bounded single-process memory (500 active demo owners, 20 recent orders each), reset on restart and removed after 24 hours without use. This is intentional and disclosed in the UI. It is NOT a durable ledger, production rate limiter, provider webhook validation or multi-server payment system. Do not reuse the simulator's public success button in real checkout.

## Verification

- `node scripts/billing-demo-check.mjs`: fixed pricing, owner isolation, malformed/oversized input, origin/disabled/public-host gates, identity verification, concurrency/idempotence, all terminal states, clock expiry, renewal/refund, quotas, Vietnam midnight, retained counts, failure not charged, isolated reset and private-error suppression. Auth transport is mocked; zero provider/AI payments or calls.
- `node scripts/prepare-billing-browser.mjs`, then `playwright-cli.cmd run-code --filename .playwright-cli/billing-demo.generated.js`: real Edge input against the built app with mocked Supabase/network and the actual compiled pure demo model. Tests guest/disabled states, quota exhaustion, AI failure, cancel/fail/timeout/success, reload, expiry, retained counts, renewal/refund, failed request/retry, reset and preservation of guest vocabulary. Passed without page errors; 390px width has no horizontal overflow. Desktop/mobile renders inspected.
- TypeScript, targeted ESLint, production build and diff checks passed. Existing account-data and real AI endpoint regression scripts passed. No semantic benchmark gold cases or real AI endpoint code changed.
- Live local endpoint smoke checks verify that an unsigned request cannot create an order. Real-user live checkout is intentionally unavailable.

## Before real payments

Confirm an eligible merchant account matching the receiving bank owner; agree a price and allowances after measuring costs; implement durable order/event/entitlement/usage storage and atomic quotas; integrate and verify provider webhooks (signature, amount, currency, order, replay, ordering); reconcile missing events; test real auth isolation, refunds and expiry; configure deployment, public callbacks and customer terms. Authenticated real AI/reading limits must be enforced by their server/database boundaries, not by this demo or browser state.
