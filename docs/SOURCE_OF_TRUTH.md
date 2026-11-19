# Wordly — Source of Truth (CURRENT state)

Read this first. It is the short, current handoff. It states what is true **now** and what must not be casually reopened. Detail lives in the specialist docs linked at the end; **Git history and the tests are the final authority on actual code state.** Superseded rules are deliberately not kept here.

> **Release state: Reading expansion is PAUSED pending semantic safety repair.** A deep audit (2026-11-10, `benchmarks/semantic-safety/README.md`) found that current Reading lookup can present and save a wrong meaning without adequate warning: confident wrong senses (`large`, `tends`), false unit promotion (`grew on`, `harder by`, `live in`, `work in`, `went on`), an explicit-selection blind spot (`farther from` → "Certainly not"), a chooser that is worded like a quiz, hides the needed sense (`counts`, `charges`) and saves with no provenance. Context Support expansion is paused too. The nine invariants are in `docs/LOOKUP.md` section 10; `npm run bench:safety` records the known failures (red until repaired).

---

## 1. Product

Passage-specific AI suggestions (2026-11-19, explicit user request, release preparation): all four existing readings now carry reviewed authoring-time dictionary sense selections. Personal imports have an optional first-lookup check whose results (including abstentions) persist inside the existing account-scoped passage record and sync with it. Exact occurrence anchors, paragraph offsets, source inventory and content fingerprints prevent stale/wrong-occurrence reuse. Suggestions keep source IDs and ai-selected provenance. Public checks require a separate feature flag, verified sign-in and the shared-quota SQL migration; the migration and rollback-only quota tests have passed on the live Wordly project. Production keys/flag are configured; deployment verification is pending. Existing target rules, authored evidence, Practice scheduling and Questions remain unchanged. Details and rollout gates: docs/PASSAGE_SENSE_CACHE.md.

First-use guidance (2026-11-19, contextual coach marks): Home has no inline onboarding section. A compact floating mark points to the first real Reading row; Start reading uses that row's destination. On the actual Reading page, the next mark points to a real word. After an actual lookup exposes an enabled Add control, the last mark points to it; successful saving completes the guide. Skip is available throughout. No Next wizard, fabricated meanings, automatic saves, or permanent layout space. Skip/completion persist under a versioned owner-scoped local key; unfinished Reading can resume. The visit marker runs inside the existing resolved-account boundary, including non-Home entries. Existing Wordly browser history (including empty stored collections), corrupt preferences, unavailable storage and unclassified signed-in accounts suppress the guide. **Detection limit:** no cloud onboarding preference or historical visit ledger exists. Fresh guest browser storage is the available first-visit signal, not proof of a new person; cleared storage/shared guest browsers cannot identify individuals. Signed-in users without a guide record are conservatively suppressed, including new accounts whose first visit cannot be established. Account keys do not inherit guest/other-account status. EN/VI follows the existing session setting. Hero, search, Reading rows and normal navigation remain unchanged. Production-browser checks cover 1280/390/320px Home pointer/target geometry, Skip/refresh and no layout shift; real Reading lookup/Add/save and completion suppression are also verified.

Research application (2026-11-19): the test-first trial now offers a meaning reference with helped-attempt tracking, one optional repeated recall pass, and an explicit return to scheduled Practice. See `docs/PRACTICE_LEARNING_RESEARCH.md` for research, decisions and limits; no new review algorithm or production activation.

Test-first Practice trial (2026-11-19): `/practice/test-first` adds a gated local experiment: multiple choice → whole-round results → own explanation/example → AI feedback. It preserves exact saved sense identities and never updates learning schedules. Public-beta/production/Vercel AI calls are blocked pending model evaluation and production quotas. See `docs/PRACTICE_TEST_FIRST.md`; the existing default Practice is unchanged.

Free public-beta preparation (2026-11-18): `WORDLY_PUBLIC_BETA=1` disables billing UI/routes and paid AI transport; `/help` and support links explain actual data handling. This is local preparation, not a public launch. Hosting, external-user SMTP, live SQL isolation and deployed end-to-end checks remain gates. See `docs/PUBLIC_BETA.md` for deployment variables and verification status.

Billing sandbox (2026-11-18): user cannot yet link a matching merchant bank account and explicitly approved proceeding with a simulated paid flow. `/plans` now previews Free/Plus, illustrative prices/allowances and server-owned simulated order transitions. It is local-only, flag-gated and completely separate from actual learning/AI access. No real QR, payment, subscription, refund or entitlement is created. Details and tests: `docs/BILLING_DEMO.md`. Account setup has since been completed by the user, who confirmed the same saved meanings appear after signing in from a second browser; earlier database-pending notes below are historical. Live SQL isolation and external-user email delivery still need independent verification.

Account implementation (2026-11-18, explicitly requested): `/account` now has Supabase email auth and separate account learning caches, explicit guest import and revision-checked cloud sync. Database migration and live email-flow verification are still pending; the last live check found no `wordly_learning` table. No paid checkout is enabled. Setup, implementation limits and test evidence are in `docs/ACCOUNTS_AND_BILLING.md`; this supersedes the old accounts-excluded scope for this feature only.

AI/edge audit (2026-11-17): `docs/AI_AND_EDGE_AUDIT_2026-11-17.md` records repaired target-offset/stale-answer, file-read race, corrupt reading ID and failed Practice persistence cases. Optional context explanations now use a separately evaluated Sonnet model; dictionary enrichment is unchanged. Small live evaluations do not establish universal semantic accuracy; exact-sense save restrictions remain in force.

Verification note (2026-11-17): the current working tree passes `bench:safety:strict` and `bench:target:strict`; the historical audit warning above is not the current test result. This does not establish universal contextual accuracy or resume content expansion. Practice verification and research proposals are recorded in `docs/PRACTICE_REVIEW_2026-11-17.md`. The user subsequently approved short rounds: main `/practice` now stops after at most five meanings and offers an optional next round without repeating completed round ids during the visit. Details and reset behaviour are in `docs/LEARNING.md`; other research proposals remain unimplemented.

- **Problem.** Vietnamese IELTS learners meet vocabulary they cannot yet use. Wordly turns *encountered* vocabulary into vocabulary they understand, remember, transfer and eventually use.
- **Learner.** Initially Vietnamese IELTS learners. English is the primary learning language; Vietnamese is support where it helps.
- **Learning unit.** An **exact meaning / sense** (word + part of speech + sense), never a bare headword.
- **Loop.** Meet → Understand → Remember → Transfer → Use → Meet again. One session does not exhaust a word.
- **Two valid entry paths; neither replaces the other.** Reading-first (Reading → inspect a word → exact sense → optional save → practice) and Dictionary-first (search → inspect senses → intentionally save → My Words → practice). Nothing is ever saved automatically.
- **Product areas.** Reading, Dictionary, My Words, Practice/Review (no separate Review route).
- **Not being built yet.** Accounts/backend, Day 7 or an advanced spaced-repetition scheduler, a mastery engine, gamification/streaks/scores, an AI-generated exercise pipeline, automated content authoring, learner-facing difficulty labels, corpus infrastructure, mandatory Sentence Use, a large Understand redesign.
- **Current direction.** The smallest coherent public MVP: core correctness (exact-sense consistency) → complete first-time journey → minimum persistence → minimum useful Reading content → public UX blockers → deployment.

## 2. Current Reading model

**Flow:** `Source-grounded passage → Read → Check your understanding → Questions → Review evidence → contextual vocabulary lookup → Practice explicitly saved meanings`.

- **Questions identify comprehension regions, not unknown vocabulary.** A wrong or unanswered question means "take another look here". Wordly never says which word the learner missed and never auto-saves or auto-highlights vocabulary from an answer.
- **Evidence review is paragraph/region level.** The relevant paragraph is marked lightly; no exact answer sentence is highlighted. Exact spans exist only as authoring/QA data. True/False/Not Given review wording is identical for all such questions so it cannot leak Not Given.
- **Checking.** Any answer order; the first check never reveals; a prominent needs-review block appears and the first unresolved question is brought into view. A still-wrong answer reveals only after the learner has reviewed that question's evidence (changing the answer alone does not unlock it; changing it to the right answer succeeds without review). Revealed choice questions show a concise `Why?`.
- **No score, no gamification, no learner-facing estimated reading time, no `Finish without questions` / `Skip questions`.** Normal Wordly navigation is the way out; Questions are not described as mandatory. Passages without questions keep their original ending.
- **Layout.** Desktop: passage left, all five questions right. Mobile (~390px): `Reading` / `Questions` panes with preserved state and scroll; lookup is a bottom sheet that keeps the tapped sentence visible.
- **Vietnamese on questions** is learner-controlled support for prompt/options/explanation/result labels; the passage is not translated wholesale; vocabulary Vietnamese stays attached to the exact sense.
- **Feedback colour contract (Reading Questions).** Neutral = unchecked / selected-not-graded. Amber = `Take another look` (answer not revealed; implies nothing about which answer is wrong). Green = confirmed correct only. Red (restrained, with an icon and words) = a confirmed wrong learner answer *after* reveal; never for uncertainty, review, Not Given or the vocabulary chooser.
- **Content direction.** Future passages are grounded in reputable real sources, then independently written for Wordly with provenance preserved and no copied prose. Difficulty is assessed only after passage and questions exist and is **not calibrated or shown to learners**. **Firecrawl is an internal source-research/authoring tool only — never a learner runtime dependency;** the content pipeline is not automated, and source reading stays bounded (long PDFs are expensive and unreliable).

## 3. Vocabulary semantic contract (frozen essentials)

Full contract: `docs/LOOKUP.md`.

- **Exact sense is the learning unit**, consistent across Reading/Dictionary → saved item → Understand → Practice → feedback → later review. Never silently substitute another sense.
- **A click expresses learner intent; context interprets the click.** The clicked word stays primary unless it cannot represent its use in that sentence.
- **A larger lexical unit is promoted only when the standalone word is inadequate**, decided per clicked constituent (promotion can be asymmetric: `air conditioning` is primary for `conditioning`, secondary for `air`). Otherwise the unit is *offered* (`Also here: …`). Ambiguous intent defaults to the click. Promotion by mere existence, adjacency or frequency is not allowed.
- **Surface, canonical form and exact sense are distinct** and are never collapsed. **Collocations are evidence, not automatic targets.**
- **Sources.** Merriam-Webster Learner's is primary. A bounded Wiktionary fallback covers only supported MW gaps, keeps its own ids and attribution. Vietnamese support attaches to the resolved exact sense and cannot change target scope.
- **Short glosses** are Wordly-authored learner support keyed by exact sense id; the source definition stays source truth and is never overwritten or presented as MW/Wiktionary text.
- **Practice context tasks use the encountered surface**; meaning tasks may use the canonical form.
- **`farther from work` regression rule.** Clicking `farther` stays on standalone physical-distance `farther`; the idiom `far from = certainly not` must never replace it. A structural rule enforces this for the general case: if MW's own examples for the clicked word use the larger unit's words literally in that frame, the unit is secondary, not promoted. It is a source-evidence rule, not a word list.
- **Semantic safety invariants (contract).** A learner action is not semantic evidence; an explicit selection is surface intent, not lexical identity; `Meaning here` needs independent support; one remaining candidate is not confidence; promotion needs sentence compatibility; translation is downstream; uncertain means honest uncertainty; save provenance and Practice must not manufacture confidence. Full text: `docs/LOOKUP.md` section 10. The current code does not yet satisfy all of them.
- **Learner-facing lookup (Reading Meaning UX POC 1).** Context-resolved/authored exact sense -> `Meaning here`. Unresolved -> a neutral `Meanings` list of the existing ranked candidates (ranking is not contextual certainty; uncertainty stays internal, not a graded question). Resolved/authored lookups show one contextual sense under the canonical heading (encountered form retained). Unresolved multi-sense definitions are behind `View dictionary meanings`, readable without an intermediate selection screen; each has its own Add. Source credits are collapsed in Reading. A learner selection stays `learner-selected` and does not raise confidence; all retained candidates remain reachable via Show more. Recognized forms with no separate definition show `Listed under “{canonical}”; no separate definition is available.` Better lexical fallback, meaning availability and very large polysemous entries remain unresolved. Detail: `docs/LOOKUP.md`.
- **Meaning organization (POC, presentation only).** An unresolved standalone lookup shows its own (phrase-less) senses as `Meanings`, grouped by part of speech with the current preferred POS first and the other POS groups fully reachable under `Other uses`; phrase-labelled senses are reachable separately under `Expressions with “{lemma}”`. The preferred POS is not contextual certainty and nothing is deleted. `Meaning here` stays reserved for context-resolved/authored senses; `Also here` stays separate; real multi-word targets are not split; learner picks stay `learner-selected`. Candidates, ranking, confidence and sense ids are unchanged. Deferred: a wrong preferred POS costs an extra tap and long expression groups stay large. **Meaning availability (POC):** when MW recognises a form but gives it no meaning of its own (undefined run-on such as `generative`) or has no entry, the Reading form lookup (`?form=1`) asks the existing live WiktAPI gap fallback (server flag `WORDLY_WIKTAPI_FALLBACK=1`, default OFF; 4 s timeout, cache; MW-usable lookups never reach it). Its source glosses get the same deterministic `wikt:` ids as the subset and always show as the neutral `Meanings` list (never `Meaning here`; learner picks stay `learner-selected`); outage/no-result keeps the MW answer. Check: `npm run test:availability`. Dictionary existence is not learner-usable meaning availability; MW stays primary; fallback availability creates no contextual confidence; learner-definition quality and fallback latency remain rollout concerns. Cross-reference-only MW stub senses are deferred. Detail: `docs/LOOKUP.md`.
- **Permanent gates.** The semantic-target benchmark (`bench:target:strict`, 40 rows) and the main/holdout resolver outputs are permanent regression gates (see §8). Never edit `benchmarks/semantic-target/cases.mjs` to make code pass.

## 4. Context Support — status: POC, not a frozen production rule

Problem found on `cities-congestion`: of 31 representative encounters only 6 resolved directly and 25 opened the uncertain-sense chooser, most of them not genuinely ambiguous to a human. Exhaustive mapping of a passage was **rejected** (manual dictionary curation). The current experiment is **selective authored support**.

- **What it is.** A passage-level pointer (`contextSupport` in the passage data: sentence + word index + exact sense id + a fingerprint of the validated source definition). Code: `src/lib/reading/context-support.ts`. It stores no definition, canonical form, source or Vietnamese; the short gloss is sense-keyed in `practice-glosses.ts`.
- **Rule.** It may bypass the chooser **only when a human editor can confidently validate ONE real exact sense**. Genuine ambiguity, a missing sense, a changed definition, or a larger-unit target falls back to the existing resolver/chooser. UX convenience never overrides semantic honesty. No runtime AI explanation.
- **Proof cases.** `attractive` → `mw:attractive:adjective:2`, `alternative` → `mw:alternative:noun:1`. Negative controls: `alongside` and `relief` (mapping removed in the final audit) stay unmapped (chooser). Editorial reasons are in `src/data/cities-congestion.ts`. The explicit user task on 2026-11-17 adds four sentence-bound validations in `urban-transport-context.ts`: contributes, allows, affordable and long-term, with captured source definitions and fingerprint tests. No exhaustive mapping or general resolver expansion.
- **Do not add mappings** without evidence from this POC. Question evidence regions and manual QA may later *prioritize* which encounters get author review (authoring-time QA, never a diagnosis of the learner).

## 5. Learning (Practice)

Detail: `docs/LEARNING.md`.

- **Day 0 (Practice POC 1 — Clean First Retrieval, not a proven final design):** Reading → selection → exactly **one** Word → Meaning question per saved exact meaning → complete. The mandatory Understand step is bypassed in the Reading-session flow; its code is retained for later evaluation. Immediate feedback (gloss/example) is unchanged. Practice works with one saved meaning; no minimum vocabulary count.
- **Day 2 (kept as is) and main `/practice` (short rounds):** known Meaning → Word ambiguity is recorded, not a reason for a broad redesign. Main Practice has a five-meaning round limit and explicit continuation; task selection/grading are unchanged.
- New Context Completion and Sentence Use exist in code but are **not auto-scheduled** unless explicitly requested.
- **Only explicitly saved exact meanings enter Practice.** Questions never auto-save vocabulary. No mastery claim from a short session; no gamification.
- Understand is unproven: do not polish it just to justify it.

## 6. Current content and product state

- **Reading Questions V1** exists on one dedicated, source-grounded passage, `cities-congestion` (5 questions: T/F/NG ×2, sentence completion, multiple choice ×2). Do not add questions to other passages or generate them dynamically without an explicit task. Do not restart from the old `Rethinking urban transport` passage.
- Firecrawl POC (provenance, bounded reading, credit controls): see `docs/READING.md`. Content pipeline is not automated.
- EN/VI: persists across client-side navigation in a session, resets on full reload, not permanently persisted.
- Guests get value before login; storage is local guest storage; no account infrastructure yet.

## 7. Engineering state

- **Stack.** Next.js (App Router; this version has breaking changes, so read `node_modules/next/dist/docs/` before Next-specific code), TypeScript, Tailwind, shadcn/ui. Supabase/Auth/Vercel are later, not automatic next steps.
- **Layout.** Reading UI in `src/components/prototype/` (`reading-session.tsx`, `reading-panel.tsx`, `reading-questions.tsx`); Reading logic in `src/lib/reading/`; dictionary sources in `src/lib/dictionary/`; passages in `src/data/`; benchmarks in `benchmarks/`; checks in `scripts/`.
- **Git checkpoints.** `e11c10c` — semantic foundation baseline. `2d6ae54` — Reading Questions V1 + evidence UX + `farther from` regression. **Current uncommitted work:** the Context Support POC, the feedback-colour semantics and this docs rebaseline.
- **Do not commit** `.agent/`, `.agents/`, `.impeccable/` (tooling state) or temp scripts. **No push** unless explicitly requested. Do not run `next build` while the dev server is running.
- **Browser checks** use real input: `playwright-cli.cmd open --browser=msedge <url>`.

## 8. Permanent gates

Run what the change touches: `npx tsc --noEmit`; targeted eslint; `npm run test:questions`; `test:context-support`; `test:promotion`; `bench:target:strict` (40 rows, 0 violations); `bench:safety:regressions` (no unexpected failure; `bench:safety:strict` is intentionally red until repaired); `test:lexical`, `test:units`, `test:fallback`, `test:wikt`, `test:vi`, `test:practice-surface`; real-browser `check:reading-questions`, `check:reading-selection`, `check:reading-uncertainty`. Resolver outputs must stay unchanged unless scoring is deliberately reopened with new evidence: `node scripts/sense-benchmark.mjs` main 5/49 auto-correct, 0 auto-wrong; `--set holdout` 2/29, 0 auto-wrong.

## 9. Immediate next priorities (short)

1. **Semantic safety repair, in order:** (a) review this evidence batch; (b) explicit-selection fix; (c) promotion safety (phrasal-verb syntax, lemma + trailing function word); (d) auto-resolution safety (one candidate with no evidence; note-only MW senses dropped by normalization); (e) chooser wording and coverage, and a working `Choose another meaning`; (f) save provenance; (g) decide the Context Support POC. Each batch must keep `bench:target:strict` and the main/holdout resolver outputs unchanged unless deliberately reopened with new evidence.
2. Only after that: resume Reading expansion and the public MVP path in `docs/PRODUCT.md`.

## 10. Frozen — do not casually reopen

- The exact-sense model and exact-sense consistency.
- The semantic target contract (click primary; promotion only when standalone is inadequate) and its benchmark.
- Day 0 and Day 2, without new evidence.
- MW primary / bounded Wiktionary fallback; Vietnamese attaches to the exact sense.
- Runtime AI must not choose a dictionary sense ID, promote the saved target or write source definitions. The explicit follow-up task on 2026-11-17 authorizes optional, separately labelled English reading explanations (see current extension below). Exact-sense Vietnamese enrichment still translates an already-chosen sense.
- No exhaustive passage-vocabulary mapping.
- No broad refactor or redesign without evidence; no new infrastructure, dependencies or skills without approval.

## Authorized local MVP extension — 2026-11-17

The user asked to finish the previously listed missing features. These are now implemented locally: personal Reading from pasted text or `.txt` (browser storage), an on-demand AI sentence explanation on unresolved lookup panels, and a basic due-date schedule in main Practice. Details, boundaries and verification: `docs/LOCAL_MVP_EXTENSION.md`. This authorization is narrower than a public release: no accounts, upload server, URL scraping, deployment, production quota service, automatic question generation or new-context exercise generator. Authored Reading/Day 0/Day 2 semantics remain unchanged. Earlier experiment-only notes below describe historical trials; the current optional explanation feature does not assign or save dictionary senses.

## Specialist docs (detail, not duplicated here)

- `docs/PRODUCT.md` — product intent, scope, MVP priorities (wins on scope conflicts).
- `docs/READING.md` — Reading Questions behavior, authoring/provenance, Context Support direction.
- `docs/LOOKUP.md` — Reading lookup, promotion rules, benchmark contract, limitations.
- `docs/LEARNING.md` — Day 0 / Day 2, task types, exercise principles.
- `docs/DICTIONARY.md`, `docs/MY_WORDS.md` — Dictionary and My Words behavior.
- `docs/DESIGN.md` — visual and interaction principles (presentation only).
- `docs/TECH_STACK.md` — stack, tooling, Firecrawl rules.

## Context selection experiment (2026-11-17; offline only)

The user requested comparison with contextual-reading products and a bounded trial. See `benchmarks/context-experiment/README.md`: 14 deliberately difficult cases, two candidate orders, two prompts, 56 live calls through the existing AI transport. V2 passes 10/14 in both orders but still makes wrong exact-sense selections; this is NOT runtime approval. No production resolver, confidence threshold, mappings or saved provenance changed in this experiment. Readlang required an account, so no head-to-head accuracy result is claimed.

## Contextual explanation experiment (2026-11-17; standalone only)

The user then authorized a trial of English explanations without forced dictionary IDs, alongside external research. See `benchmarks/explanation-experiment/README.md`: 21 cases, 63 live calls across three variants. The short variant has 17 provisionally acceptable explanations, two appropriate abstentions and two scope issues in an agent review. It was tuned on the same cases, not independently validated. Raw outputs and per-case review are preserved. No runtime AI, saved-meaning provenance, Practice or passage-import UI changed; the runtime freeze above remains in force. This is evidence for further evaluation, not production approval or an accuracy claim.
