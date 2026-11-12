# Wordly — Technical Specification

## Development Principle

Keep the current prototype-to-public-MVP path simple.

Do not introduce infrastructure that Wordly does not yet need.

---

## Core Stack

Framework:
Next.js

Language:
TypeScript

Styling:
Tailwind CSS

Base UI:
shadcn/ui

Database:
Supabase (later in development)

Authentication:
Supabase Auth (later in development)

Hosting:
Vercel

Version control:
Git + GitHub

Repository:
Private during early development

---

## AI Coding

Primary coding workflow may use Claude Code or another approved agent environment.

The agent implements Wordly according to the specification and the current task; it does not own product decisions.

It must not redefine product requirements without approval.

---

## Agent Context

Project specifications live in:

/docs

Agents read `docs/SOURCE_OF_TRUTH.md` first (current state), then only the specialist doc relevant to the task, before making major product or architecture changes. Git history and the tests are the final authority on actual code state.

---

## Agent Skills

Use selected open-source Agent Skills when they improve development quality.

Potential categories:

- frontend development
- Next.js / React
- accessibility
- testing
- debugging
- Git
- documentation

Do not install large numbers of irrelevant skills.

---

## UI Tools

shadcn/ui:
Primary component foundation.

Impeccable:
Use where compatible for frontend audit and UI polishing.

M3E Canvas:
Use selectively as a source of suitable components or interaction ideas.

Do not convert Wordly into a Material 3 design system.

Wordly's DESIGN.md remains the source of truth.

---

## Open-source Rules

Before integrating a GitHub repository:

1. Check license.
2. Confirm commercial use is allowed.
3. Check compatibility with the Wordly stack.
4. Assess dependencies and complexity.
5. Prefer individual useful components/skills over cloning entire repositories.
6. Do not allow external tools to override Wordly product specifications.

---

## Firecrawl

Firecrawl is an internal source-research and content-authoring tool. It is not part of the learner-facing runtime and must not be called from product code. Keep source reading bounded and set credit limits (long PDFs are expensive and unreliable). The content-authoring pipeline is not automated. See `docs/READING.md`.

---

## AI Product Architecture

Do not tightly couple Wordly to one AI provider.

Future application functions should use abstractions such as:

evaluateMeaning()
evaluateExample()
evaluateWriting()

The underlying provider should be replaceable.

Writing is not implemented in V1.

---

## Current Development Order

The learning prototype exists. Current work should move toward the smallest publicable MVP rather than replaying the original V1 build order.

Prioritize:

1. Core correctness and exact-sense consistency
2. Complete first-time user journey
3. Minimum persistence / real-user requirements
4. Minimum useful IELTS Reading/content set
5. Public-facing blockers and major mobile/error/loading issues
6. Production build/deployment reliability

Authentication, Supabase, advanced AI evaluation, and production-scale infrastructure are not automatic next steps. Add them only when a concrete MVP requirement justifies them.
