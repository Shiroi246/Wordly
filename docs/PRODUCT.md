# Wordly — Product Specification

## Product

Wordly is a dictionary-first English vocabulary learning platform.

The core goal is not simply to help users recognize definitions. Wordly helps users understand a word, choose the exact meaning they want to learn, explain that meaning in their own words, and use it correctly.

Core principle:

Understand → Choose → Learn → Explain → Use → Remember

The user controls which vocabulary enters their learning system.

---

## Target Market

Initial market: Vietnam.

Wordly should not be built only for IELTS learners.

Initial learning paths may include:

- Beginner
- IELTS

More paths may be added later.

Do not force CEFR levels such as A1–C2 in V1.

---

## Core Product Structure

V1 contains:

1. Dictionary
2. My Words
3. Learn
4. Authentication / guest saving

Writing is NOT part of V1.

Do not display unfinished Writing features or "Coming Soon" links.

---

## Dictionary-first Model

Dictionary is the main entry point.

Typical flow:

Search / Explore
→ View a word
→ Understand its meanings
→ User chooses a specific meaning
→ Add that meaning to My Words
→ Practice saved meanings later

Never automatically add a displayed word to My Words.

---

## User Control

A user saves:

word + part of speech + specific meaning

NOT merely the word itself.

Example:

issue · noun
= a problem or subject being discussed

and

issue · verb
= to officially provide something

are separate learning items.

---

## Language

Provide an EN / VI toggle.

The user decides whether Vietnamese support is visible.

Do not automatically determine language support from the learner's level.

---

## Guest Users

Visitors can use the dictionary without an account.

Guest learners can save approximately 5–10 meanings locally before Wordly encourages account creation.

The login prompt should explain:

"Keep your words"

Sign in to keep your saved words and access them on other devices.

Warning:

Words saved without an account are stored only on this device and may be lost if browser data is cleared.

Do not block the user immediately.

---

## Product Principles

- User choice over forced learning paths.
- Active vocabulary over definition memorization.
- AI should help users think, not do the work for them.
- Clear and calm feedback.
- Do not use judgmental language.
- Keep the product focused and simple.
- Do not add features without a clear learning purpose.