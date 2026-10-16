# Wordly — My Words Specification

## Purpose

My Words contains vocabulary meanings that the learner explicitly chose to learn.

Wordly must never automatically fill My Words with every word the user views.

---

## Saved Item

A saved item contains at minimum:

- word
- part of speech
- specific meaning
- date added

Example:

address
verb
to deal with or discuss a problem

This must be separate from:

address
noun
the details of where someone lives

---

## Display

My Words should make part of speech visible.

Example:

address · verb
deal with a problem

issue · noun
a problem or topic

issue · verb
officially provide something

---

## Status

Future learning status may include:

- New
- Learning
- Review
- Mastered

Do not over-engineer mastery scoring in the first UI prototype.

---

## Guest Storage

Guest users can save words locally in the browser.

After roughly 5 saved meanings, Wordly may encourage sign-in.

If dismissed, a later reminder around 10 saved meanings is acceptable.

Do not repeatedly interrupt the learner.

---

## Guest Warning

The sign-in prompt should make clear:

Words saved without an account are stored only on this device and may be lost if browser data is cleared.

---

## Account Storage

When account functionality is implemented:

- use Supabase Auth
- use Supabase database
- allow Google login
- support email login if practical
- sync My Words across devices

Guest saved meanings should migrate to the account after sign-in where possible.

---

## Security

Use Supabase Row Level Security when cloud storage is introduced.

A user must only be able to access their own private learning data.