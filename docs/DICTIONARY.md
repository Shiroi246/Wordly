# Wordly — Dictionary Specification

## Purpose

Dictionary is one of Wordly's two core entry paths, alongside Reading.

It should help learners explore how a word is actually used, including senses beyond the current Reading context, not simply provide a translation.

Dictionary search and exploration should not force the learner into a learning session.

---

## Search

Users can search for an English word.

Dictionary entries should support multiple meanings (senses).

The Dictionary is Merriam-Webster-first, with Wiktionary used only for MW meaning gaps; provider inventories are never merged. Ordinary search asks MW; only if MW has no usable independent meaning (not found, or an undefined derived form) does it try the existing flag-gated Wiktionary gap lookup (`WORDLY_WIKTAPI_FALLBACK`, default OFF), and a usable result renders as a normal Dictionary entry that keeps its `wikt:` exact-sense ids and attribution and stays out of MW-only enrichment. A provider failure is not shown as "no entry". A saved Wiktionary meaning opened from My Words (`meaning=wikt:...`) is hydrated from Wiktionary alone.

Do not collapse all meanings into one generic definition.

---

## Word Header

Display:

- word
- pronunciation audio button
- IPA when available
- part of speech

Keep pronunciation simple: provide an audio control near the headword and IPA when available. Do not add US/UK pronunciation complexity unless it becomes useful later.

Example:

substantial [speaker]

/səbˈstæn.ʃəl/

adjective

---

## Meanings

Each meaning is a separate potential learning item, and the learner chooses whether to save it.

For every meaning, display when available:

1. English definition
2. Vietnamese explanation when VI is enabled
3. relevant discovery tags or usage/register information
4. example
5. context explanation when useful
6. collocations
7. an action to intentionally save this specific meaning

Discovery tags may include:

- IELTS
- Academic
- Formal
- Informal
- future topic or difficulty tags, if introduced

Do not show learner-facing **Common meaning** / **Less common meaning** headings. When reliable information supports it, order meanings by usefulness/commonness with more useful meanings first.

Do not hide useful less-common meanings. Frequency may inform ordering without becoming a prominent learner-facing label.

---

## Add Meaning

Every meaning has its own:

+ Add

The action saves:

word
+ part of speech
+ exact meaning/sense

Do not save all meanings of the word at once.

Saving must always be an explicit learner action. Saving one meaning does not save or mark other meanings of the same headword as learned.

---

## Examples

Examples should show natural usage.

When Vietnamese mode is enabled, a Vietnamese explanation or translation may appear beneath the example.

---

## Context

When useful, explain why the word fits the sentence.

The goal is to teach usage, not just definition.

---

## Collocations

Show common word combinations.

Example:

substantial increase
substantial evidence
substantial amount

Prioritize natural and useful combinations.

---

## Word Family / Connections

Word family and related connections are secondary reference information that can help learners understand related vocabulary.

They may include:

- related roots
- prefixes/suffixes
- word family
- related forms
- useful etymology

Only provide word breakdowns when they genuinely help learning.

Do not force etymology onto every word.

Example:

predict

pre- = before
dict = say

predict ≈ say beforehand

---

## Adding Related Meanings

When Wordly can present a specific meaning/sense for a related word, the learner may intentionally save that meaning. Saving must preserve:

word
+ part of speech
+ specific meaning

Never save an ambiguous word without identifying the intended meaning.

Do not make every related word require or display an Add action when its meaning is not available.

---

## Synonyms

Synonyms should appear near the bottom of the dictionary entry.

Use the current UI label:

**Synonym**

Do not imply that synonyms are interchangeable in every context. Where useful, allow the learner to inspect a synonym's meaning. Only offer a direct save action when Wordly can show a specific meaning/sense for the learner to choose; not every synonym needs an Add action.

---

## Data Quality and MVP

Do not rely on generative AI alone as the source of dictionary facts. AI must not invent dictionary senses.

During MVP validation, mock dictionary data is acceptable. A production dictionary API is not required before the core interaction model is sound.

Future / Optional: AI may help with:

- simpler explanations
- Vietnamese support
- context explanations
- selecting the closest meaning
- learning suggestions
