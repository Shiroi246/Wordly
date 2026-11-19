# Browser compatibility — 2026-11-19

The user's iPhone 6s Plus runs iOS 15.8.7 and remained at “Opening Wordly…”.
The exact device failure has not been reproduced on old WebKit. The former
Safari 16.4 framework defaults were a compatibility risk, not proof of its cause.

## Target and limits

Safari/iOS Safari 15.6+ is now the **build target**, covering the iOS 15.8 device
family. It is an extended-compatibility target, not a claim that Next.js officially
supports Safari 15 or that testing on the actual phone has passed. Chrome/Edge 111+
and Firefox 111+ targets are unchanged. No lower minimum is promised without testing.

- Tailwind 3.4.19 and its matching class-merging utility replace Tailwind 4.
  Existing Wordly color, type, radius and shadow tokens are retained. Autoprefixer
  uses the browser targets; source CSS no longer relies on `color-mix()`.
- Account, personal-sense and billing-demo browser requests use AbortController
  with a timer instead of unsupported AbortSignal.any/timeout helpers. Caller
  cancellation is preserved through response-body reading; listeners/timers are
  released on cancellation, network failure or the bounded deadline.
- An unresolved account startup shows a reload action after 15 seconds. It never
  opens guest storage while account identity remains unknown. This recovery UI
  requires JavaScript hydration; it does not repair failure to load/parse scripts.
- Next.js, React, product layout, stored-data formats and semantic rules are unchanged.

## Verification

- Production build/typecheck, targeted ESLint, `node scripts/browser-fetch-check.mjs`,
  `node scripts/account-check.mjs`, and `npm run bench:target:strict` passed.
- Edge production-browser comparison: Home, Reading list, Dictionary, My Words,
  Account and urban-transport Reading at 1280px and 390px. Measured element geometry,
  font sizes and line heights stayed equal; no horizontal overflow. One text-color
  difference was a hovered Home link. Mobile Reading was visually inspected.
- Existing `scripts/account.playwright.js` passed with AbortSignal.any/timeout
  removed before page startup: sign-up/reset mocks, login/retry, reload, guest
  import, account isolation, logout, cloud-conflict/backup and mobile width.
- `scripts/browser-compat.playwright.js` checks six mobile routes with those APIs
  removed and a stalled refresh with no real credential/network request. Run with
  `playwright-cli.cmd -s=compat open --browser=msedge http://localhost:3105`, then
  `playwright-cli.cmd -s=compat run-code --filename scripts/browser-compat.playwright.js`.

Before declaring device support, deploy with user authorization and test the actual
iOS 15.8.7 phone: open Home, Reading lookup/selection/save, Dictionary, Practice and
sign-in/sync. Modern Chromium with disabled APIs is not a Safari 15 emulator.
