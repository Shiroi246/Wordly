# Wordly — Dictionary Specification

## Purpose

Dictionary is the center of Wordly.

It should help learners understand how a word is actually used, not simply provide a translation.

---

## Search

Users can search for an English word.

Dictionary entries should support multiple meanings (senses).

Do not collapse all meanings into one generic definition.

---

## Word Header

Display:

- word
- pronunciation audio button
- IPA when available
- part of speech

Example:

substantial [speaker]

/səbˈstæn.ʃəl/

adjective

---

## Meanings

Each meaning is treated as a separate learning item.

For every meaning, display when available:

1. English definition
2. Vietnamese explanation when VI is enabled
3. usage/register labels
4. example
5. context explanation when useful
6. collocations
7. + Add

Possible labels include:

- Common
- IELTS
- Academic
- Formal
- Informal
- Less common
- Rare

Do not hide useful less-common meanings.

Clearly label them instead.

---

## Add Meaning

Every meaning has its own:

+ Add

The action saves:

word
+ part of speech
+ exact meaning/sense

Do not save all meanings of the word at once.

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

## Word Connections

Word Connections help learners understand related vocabulary.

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

## Adding Word Connections

Each useful connected word may have its own:

+ Add

Saving a connected word must still save:

word
+ part of speech
+ specific meaning

Never save an ambiguous word without identifying the intended meaning.

---

## Synonyms

Synonyms should appear near the bottom of the dictionary entry.

Use the heading:

Synonyms

Do NOT use:

Similar Words

Synonyms should not imply that words are interchangeable in every context.

Where useful, allow the learner to inspect the synonym's meaning before adding it.

---

## Dictionary Data Quality

Do not rely on generative AI alone as the source of dictionary facts.

Use reliable dictionary/lexical data as the foundation.

AI may later help with:

- simpler explanations
- Vietnamese support
- context explanations
- selecting the closest meaning
- learning suggestions

AI must not invent dictionary senses.

---

## V1 Development

During initial UI development, use mock dictionary data.

Do not connect a production dictionary API until the interface and data structure are approved.