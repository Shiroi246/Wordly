<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Wordly Agent Instructions

## Where to read (route by task, do not load every doc)

1. **Always read `docs/SOURCE_OF_TRUTH.md` first.** It is the concise CURRENT product and engineering state (what is true now, what is frozen, what is a POC, what the gates are).
2. **Then read only the specialist doc for the task** — they hold implementation detail, not current state:
   - Reading, Questions, content authoring → `docs/READING.md`
   - Lookup, target selection, promotion, benchmark → `docs/LOOKUP.md`
   - Practice, Day 0 / Day 2 → `docs/LEARNING.md`
   - Dictionary → `docs/DICTIONARY.md`; My Words → `docs/MY_WORDS.md`
   - Visual / interaction → `docs/DESIGN.md`; stack, tooling, Firecrawl → `docs/TECH_STACK.md`
   - Scope or product-intent conflicts → `docs/PRODUCT.md`
3. Do **not** load every historical doc by default; this keeps context small.
4. Treat `SOURCE_OF_TRUTH.md` as the CURRENT product state and the specialist docs as detail references. **Git history and the tests are the final authority on actual code state.**

If documents conflict: PRODUCT governs scope, feature docs govern behavior within that scope, DESIGN governs presentation only. Report a meaningful conflict instead of guessing.

## Product rules

- Wordly has two valid entry paths: Reading-first and Dictionary-first. Do not make either path silently replace the other.
- Users save specific meanings/senses, not generic whole words.
- Never automatically save a searched word.
- Practice/review operates on saved exact meanings.
- Practice must remain meaningful with one saved meaning.
- Do not require a minimum vocabulary count before learning.
- Day 0 is currently frozen: Reading → Understand → at most one retrieval question per saved meaning → completion. Do not redesign it without explicit evidence/task scope.
- Keep the existing Day 2 implementation unless the task explicitly targets it; Meaning → Word ambiguity is known but not yet a reason for broad redesign.
- New Context Completion and Sentence Use may exist in code but must not be auto-scheduled unless explicitly requested.
- Exact-sense consistency is a hard rule across Reading/Dictionary → saved item → Practice → feedback → later review.
- Reading lookup follows `docs/LOOKUP.md`: the clicked word stays primary unless it cannot represent its use; a larger lexical unit is promoted per clicked constituent only then; otherwise it is offered as `Also here: …`. Collocations are context, not targets.
- Surface form, canonical lexical unit and exact sense are distinct and must not be collapsed. Practice context tasks use the encountered form; meaning tasks may use the canonical form.
- Merriam-Webster is the primary lexical source; the bounded Wiktionary fallback is only for supported MW source gaps and keeps its own ids and attribution. Vietnamese support attaches to the resolved exact sense and cannot change target scope.
- The contextual vocabulary / semantic foundation is frozen at commit `e11c10c`, plus the `farther from` correctness fix recorded in `docs/LOOKUP.md`. Selective authored Context Support is a **POC** (`docs/SOURCE_OF_TRUTH.md` section 4): it may bypass the chooser only when one exact sense is confidently human-validated; do not add mappings or expand it without explicit evidence/task.
- **Reading expansion and Context Support expansion are paused pending semantic safety repair** (audit 2026-11-10). The nine semantic safety invariants in `docs/LOOKUP.md` section 10 are the contract (a learner action is not semantic evidence; explicit selection is surface intent; `Meaning here` needs independent support; promotion needs sentence compatibility). `npm run bench:safety:regressions` must stay green; `bench:safety:strict` is intentionally red until the repair batches land and must never be weakened.
- Reading Questions follow `docs/READING.md`: `Read → Check understanding → Questions → Review evidence → Vocabulary lookup → Practice`. A wrong or uncertain answer shows where comprehension may have broken down; it does not prove the learner lacks a particular word, and vocabulary must not be diagnosed automatically from it. `See it in the reading` returns the learner to the exact evidence, where the existing lookup system applies. `Finish reading` is no longer assumed to be the main end-of-passage CTA.
- Reading Questions V1 exists as an experiment on the dedicated passage `cities-congestion` (see `docs/READING.md` section 7). Keep `npm run test:questions` and `npm run check:reading-questions` passing when changing it. Do not add questions to other passages or generate them dynamically without an explicit task, and do not restart from the old `Rethinking urban transport` passage.
- Future Reading content is grounded in reputable real sources and independently written for Wordly, with provenance preserved and no copied source prose. Difficulty is assessed after the passage and questions exist, and uncalibrated difficulty labels are not shown to learners.
- Firecrawl is an internal source-research/authoring tool only, never a learner-facing runtime dependency. Do not automate the Firecrawl content pipeline, and keep source reading bounded (long PDFs are expensive and unreliable).
- Do not imply mastery from a short practice session.
- English remains the primary learning language.
- EN/VI state persists across client-side route navigation in the same session.
- A full page reload resets EN/VI to the default state.
- Do not permanently persist the EN/VI preference.
- Guests should receive useful value before login is required.
- Do not treat one learner action as proof of proficiency, interest, or mastery.

## UX rules

- Prefer familiar interaction patterns.
- Keep the interface calm, simple, light, and readable.
- Avoid unnecessary animation, badges, status labels, and visual complexity.
- Do not create a complex learning-status icon system.
- Saved headwords in My Words should directly open the corresponding Dictionary meaning.
- Secondary actions such as Remove should not obscure the primary Dictionary navigation action.
- If bulk selection exists, use familiar checkboxes/tick selection.
- Do not reintroduce learner-facing “Common meaning” / “Less common meaning” headings; use reliable usefulness/commonness only to inform sense ordering.
- Discovery tags such as Academic and IELTS should only look interactive when they have useful behavior.
- Do not make every synonym or related word directly addable unless a specific meaning can be intentionally saved.

## Scope discipline

- Do not redesign Wordly unless explicitly asked.
- Do not add features merely because they are common in other products.
- Do not implement future/optional ideas as MVP requirements.
- Do not introduce a dedicated Review route unless explicitly requested.
- Do not introduce account infrastructure, production dictionary APIs, advanced AI evaluation, folders, or large organization systems unless explicitly requested.
- Mock data is acceptable while validating the core product loop.
- Prefer small changes that strengthen the end-to-end core loop.

## Coding workflow

### Think before coding

- Clarify the requested outcome and success criteria before editing.
- If the existing implementation already satisfies the task, make no code change.
- If external research is needed, keep it scoped to the current implementation question; do not turn a coding task into a broad product survey.
- Prefer the smallest solution that satisfies the request.
- Do not refactor neighboring code, add abstractions, or install dependencies unless they are necessary for the requested outcome.
- Every changed line should serve the requested goal or its targeted verification.
- When uncertain about a product decision, surface the uncertainty instead of guessing or inventing a feature.

Before editing:
1. Read the relevant docs.
2. Inspect the existing implementation.
3. Preserve working behavior unless the requested change requires altering it.
4. Identify conflicts with product documentation rather than silently choosing a different behavior.

After editing:
1. Check the diff.
2. Run appropriate lint/type/build checks when practical. For lookup, target-selection, Practice-surface or Vietnamese changes, `npm run bench:target:strict` must keep passing (never edit `benchmarks/semantic-target/cases.mjs` to make code pass), and the main/holdout resolver benchmarks must stay unchanged unless there is new evidence.
3. For Reading interaction changes, verify with real browser input where appropriate (click vs native text selection, lookup panel behavior); unit tests and programmatic selection cannot establish this. `playwright-cli.cmd open --browser=msedge <url>` works on this machine.
4. Report exactly what changed.
5. Report anything that remains incomplete.
6. Do not commit unless explicitly asked.

## Skills and external guidance

Installed skills are supporting tools, not product authorities.

Priority order:
1. Explicit instructions from the current task/user
2. Wordly product decisions and approved UI behavior
3. docs/PRODUCT.md
4. Feature docs: DICTIONARY.md, MY_WORDS.md, LEARNING.md
5. docs/DESIGN.md
6. Project skills and external best-practice guidance
7. Generic conventions

Rules:
- Skills may audit, verify, diagnose, or recommend.
- A skill must not override an established Wordly product or UI decision.
- Do not redesign existing approved UI solely because a generic design skill recommends another pattern.
- When skill guidance conflicts with Wordly documentation or an approved UI decision, follow Wordly.
- If the conflict is meaningful, report it instead of silently changing the product.
- Do not install additional skills, packages, dependencies, or tools without explicit approval.
- Do not automatically apply every audit finding.
- Separate actual bugs/regressions from preferences and optional improvements.
- Use browser/rendered evidence when making visual claims whenever practical.
- Preserve approved behavior while fixing implementation issues.
