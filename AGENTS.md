<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Wordly Agent Instructions

## Source of truth

Before changing Wordly product behavior or UI, read the relevant documentation in `docs/`.

Documentation hierarchy:

1. `docs/PRODUCT.md`
   - Product intent
   - MVP priorities
   - Current vs. future scope
   - Wins when product requirements conflict

2. Feature documentation
   - `docs/DICTIONARY.md`
   - `docs/MY_WORDS.md`
   - `docs/LEARNING.md`
   - Defines feature-specific behavior within PRODUCT scope

3. `docs/DESIGN.md`
   - Visual and interaction principles
   - Must not introduce new product requirements

If documents conflict, follow this hierarchy rather than guessing.

## Product rules

- Wordly is dictionary-first.
- Users save specific meanings/senses, not generic whole words.
- Never automatically save a searched word.
- Learn operates on saved meanings.
- Learn must work with one saved meaning.
- Do not require a minimum vocabulary count before learning.
- Keep the learning progression flexible rather than forcing a rigid sequence.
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
- Frequency headings such as "Common meaning" and "Less common meaning" are not discovery tags.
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

Before editing:
1. Read the relevant docs.
2. Inspect the existing implementation.
3. Preserve working behavior unless the requested change requires altering it.
4. Identify conflicts with product documentation rather than silently choosing a different behavior.

After editing:
1. Check the diff.
2. Run appropriate lint/type/build checks when practical.
3. Report exactly what changed.
4. Report anything that remains incomplete.
5. Do not commit unless explicitly asked.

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
