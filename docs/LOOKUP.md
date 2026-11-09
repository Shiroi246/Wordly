# Wordly — Reading Lookup & Semantic Target Specification

## Status

**Frozen architecture. Manually tested and approved.** This document is the durable record of how Reading lookup decides what the learner is asking about, and how that one decision flows through Save, My Words, Practice and Vietnamese support.

It supersedes any earlier Reading lookup rule that conflicts with it (see *Superseded rules* at the end). In the documentation hierarchy it is a feature document: it works within `docs/PRODUCT.md` and is not overridden by `docs/DESIGN.md`.

Do not reopen these decisions without new evidence. Behavior changes must keep the regression gates below passing.

The foundation is frozen at commit `e11c10c`, with one later correctness fix: the source-evidence veto that prevents `farther from` → `far from` (sections 3 and 8). Reading Questions (`docs/READING.md`) build on it without changing it: when a learner returns to the evidence for a question, they inspect words and phrases through this lookup exactly as specified here. A wrong answer is not treated as a lookup, a save, or proof that a particular word is unknown.

---

## 1. Core principles

- **Exact sense remains the learning unit.** Wordly saves, practices and reviews a specific meaning, never a bare word.
- **A click expresses learner intent; context helps interpret it.** Context may select a standalone sense, normalize morphology, discover a larger lexical unit and offer it. It does not normally replace what the learner clicked.
- **The clicked word stays primary when it can accurately represent its use** in that sentence.
- **A larger lexical unit becomes primary only when the clicked constituent cannot adequately represent the encountered use.**
- **Promotion is per clicked constituent and may be asymmetric inside one expression.** In `air conditioning`, clicking `conditioning` promotes the unit (standalone senses such as *training* do not represent the use), while clicking `air` keeps `air` primary.
- **When both readings are valid, the click wins.** The larger unit is offered secondarily as **`Also here: …`**. Wordly does not guess intent.
- **Collocations are context evidence, not learning targets.** `health risks`, `mental effort`, `travel habits` may help choose the sense of the clicked word; they never become saveable multi-word targets because the words occur together.
- **Prefer a false non-promotion to a false promotion.** If the evidence cannot establish that the clicked word is inadequate, the click stays primary. A false non-promotion costs one learner click; a false promotion changes what the learner asked about.
- **A promoted unit always keeps a secondary route back** to the single word (`Just one word: …`).
- **Never save automatically.** A lookup, an offer or a promotion saves nothing.

## 2. The target model: three distinct things

Wordly keeps these separate everywhere (Reading, Save, My Words, Practice). Never collapse them into one string.

| | What it is | Example | Where it lives |
|---|---|---|---|
| **Encountered surface** | the words as written in the Reading | `taken place`, `greater`, `green space` | saved `sourceWord`; selection `surface`; the sentence span |
| **Canonical lexical unit** | the dictionary form of the unit that carries the meaning | `take place`, `great`, `greenspace` | saved `word`; selection `canonical` (the lookup query) |
| **Exact sense** | the real dictionary sense of that unit in this context | `mw:take-place:phrase:1`, `wikt:greenspace:noun:…` | saved `id` |

Normalization (lemma, plural, spelling, hyphen/space) is a **search mechanism**. The lemma is not automatically the learning target, and nothing pretends the Reading contained the canonical form.

Sense ids are source-specific and never merged: `mw:…` for Merriam-Webster, `wikt:{headword}:{pos}:{hash of the gloss}` for the Wiktionary fallback (Wiktextract provides no sense id; the position in the entry is deliberately not part of the id). A saved Wiktionary meaning also carries a `source` object (provider, entry, page URL, license, license URL).

## 3. How promotion is decided

For each (verified unit, clicked constituent), discovery assigns a **role** — `primary` (replaces the click) or `secondary` (offered next to it) — and a **basis** explaining why. The first matching rule wins (`src/lib/reading/unit-role.ts`):

1. **Weak evidence** (MW only mentions the expression in stems/example phrases, no sense of its own): secondary. Discovery-only evidence is never saveable.
2. **Phrasal verb** (MW marks the run-on `phrasal verb`): primary, from either constituent. The particle changes the lexical meaning (`point out`).
3. **Productive frame** (a leading function word plus one content word: `for example`, `not necessarily`, `as a result`): secondary. A regular syntactic pattern is not lexical dependence.
4. **No definition to compare:** secondary (conservative).
5. **Vetoes — any evidence that the clicked word explains itself keeps it primary:**
   - the unit's definition is built from the clicked word ("a system for cooling the *air*");
   - the definition's head term is one the word's own senses name ("a *roof* that…", "an *area*…");
   - the word's own senses share two or more defining content words with the unit;
   - **source evidence of literal use:** the unit's words occur, contiguously and in order, in an example sentence of the clicked word's own (non-idiom) senses. MW itself then shows the word used in that frame, so it can represent itself and the larger unit stays secondary (`literal-use-attested`). This is a structural rule, not a word list.
   Dictionary usage notes after an em dash ("—often used before another noun") are not meaning and are ignored.
6. **Otherwise** primary: nothing in the word's own senses accounts for the unit (`take place`, `rather than`, `conditioning`).

Only rule 2 (explicit MW metadata) and rule 6 can promote. **Rule 6 promotes by absence of adequacy evidence and is the part to distrust**; its failure modes (different definition wording, head-term extraction that expects "a noun that…", a crude stemmer) are documented in the code. The semantic-target benchmark, not this function, is the authority.

The decision does **not** depend on the source. A Wiktionary unit is not automatically secondary and an MW unit is not automatically primary. A dictionary multi-word headword, a verified phrase, adjacency, commonness, being a compound, or being saveable are each **insufficient** to promote.

## 4. Sources

- **Merriam-Webster Learner's Dictionary is the primary lexical source** and always wins. If MW has a defined unit around the click, the fallback source is never consulted.
- **The bounded Wiktionary/Wiktextract fallback** (English Wiktionary, CC BY-SA 4.0, structured by Wiktextract, distributed by Kaikki.org) is used **only for supported MW source gaps**. It is a small checked-in subset (`src/data/lexical-sources/`), not the dump and not a live service. Current content covers `green space` (listed under `greenspace`), `green roof(s)`, and entries recorded as unusable (`urban heat island` has no entry; `move around` has no sense for the Reading use).
- A fallback unit must be a headword or a form the source itself lists (reciprocally verified). Nothing is guessed, shortened or concatenated, and no n-gram is ever looked up freely.
- **Attribution stays with the English source definition** wherever it is shown: `Source: Wiktionary · CC BY-SA 4.0`, linking the entry and the license. The Wiktionary gloss is never rewritten. Wordly short glosses and Vietnamese support are Wordly learning support, not Wiktionary text.
- No AI definitions, no AI-invented lexical units, no additional dictionary source.
- The Dictionary page is **not** a merged MW + Wiktionary product. The fallback exists for Reading source gaps.

## 5. Explanation and presentation in Reading

- **Source/full definitions preserve correctness; Wordly short glosses give the simplest accurate learner explanation.** A short gloss is separate from the definition, is keyed to the exact sense id, never changes sense boundaries and never replaces the source text. A sense without a controlled short gloss shows its source definition (a source definition from another dictionary is never trimmed).
- **Reading does not repeat visible context.** The Reading sentence is visible beside the panel on desktop, so the panel does not repeat it.
- **An example appears only when it materially helps:** it must fit the encountered form, and the meaning shown must be a long gloss that needs one. A controlled short gloss, or a gloss that is already one short line, needs no example.
- The active word/unit keeps the **underline** state: no bold, no background fill, no width change, no reflow.
- **Uncertainty is shown, not hidden.** When the sense of the resolved target is not established, the learner chooses among the real senses of *that target* (`Which meaning fits “…” here?`). Dictionary order is never presented as "likely". Nothing can be saved before a sense is chosen. A larger unit that is relevant but not promoted appears as `Also here: …`, one consistent pattern (there is no separate `Check "…"` pattern).

## 6. Vietnamese support

- Vietnamese attaches to the **resolved exact sense** through one boundary (`src/lib/dictionary/enrichment.ts`): ordinary MW senses, MW defined run-ons and Wiktionary fallback senses all use it. Each sense is an indexed item in one request; the count and order must match; the result is merged into the same sense object, so it travels with its id and English definition.
- **Vietnamese cannot change target scope.** It never reinterprets the clicked surface, headword, canonical form or surrounding phrase, and it has no authority to promote a unit.
- English remains primary; Vietnamese is secondary support in the established `text-vi` style.
- **If support cannot be produced safely, show none.** Never fall back to a headword, root, candidate #1 or another sense's translation.
- Late enrichment may patch an already-saved meaning only when the id **and** the English definition still match and no Vietnamese exists yet; it never recreates a removed item.
- EN/VI state persists across client-side navigation and resets on a full reload; it is never permanently persisted.

## 7. Save, My Words and Practice

- Save persists the resolved semantic target: sense id, canonical `word`, `sourceWord` (the encountered form), POS, the full source definition and, for fallback senses, `source`. Clicking `roofs` saves standalone `roof`; only explicitly choosing the offered unit saves `green roof`.
- My Words presents the saved target. A saved fallback sense links its headword to the source's own entry (there is no MW Dictionary page for it) and shows the encountered form and attribution as secondary information.
- **Practice distinguishes meaning tasks from context tasks.**
  - *Meaning tasks* (what word has this meaning?) may use the canonical lexical identity.
  - *Context/surface tasks* (anything built from the original Reading sentence) use the **encountered form**: the blank covers the whole saved span as one target, the expected answer is the surface as written (`taken place`, `greater`, `air conditioning`, `green space`), and the canonical form is not accepted where it does not fit the sentence. Target scope decides blank scope: standalone `space` blanks only `space`; the saved compound blanks `green space`.
  - The encountered form is the existing `sourceWord`. It is looked up in the sentence by whole words, ignoring case, treating hyphen and space alike.
- **Day 0 and Day 2 remain frozen** (see `docs/LEARNING.md`). Nothing here changes scheduling, task count or task selection.

## 8. Permanent regression gates

The **semantic-target benchmark is a permanent regression gate**: `npm run bench:target:strict`. Contract: **40 click rows over 23 real Reading expressions**, covering standalone polysemy, inflection, strong lexical units, compositional compounds, collocations, function-word constituents, ambiguous intent, source fallback and unsupported cases. Expectations live in `benchmarks/semantic-target/cases.mjs` and encode the product contract; **do not edit them to make code pass**. It gates target selection, offers, save scope, surface at Save and in Practice, source, gloss, and exact-sense Vietnamese (VI_MISMATCH and VI_MISSING must be zero under the stand-in translator). `npm run bench:target` reports without failing; `bench:target:strict:all` is an alias of the strict gate.

State: strict gate passing (0 of 40 rows violate a gated dimension).

**Permanent correctness case — `move farther from work`.** Clicking `farther` must stay on the standalone, physical-distance `farther` (`mw:farther:adverb:1`); the idiom `far from` (= certainly not) must never replace that encounter. Before the source-evidence veto above, `far from` was promoted by absence of adequacy evidence (rule 6). The idiom may still be **offered** (`Also here`), never primary. The fixture uses real MW captures (`far`, `farther`, `far from`, plus the neighbour words the lookup needs); `test:promotion` also guards that a genuine `far from perfect` keeps the expression offered.

Supporting suites (all passing at freeze): `test:lexical`, `test:units`, `test:fallback`, `test:wikt`, `test:promotion`, `test:practice-surface`, `test:vi`, plus the real-browser checks `check:reading-selection` and `check:reading-uncertainty`. Reading interaction changes must also be checked with real browser input.

**Resolver outputs are preserved.** `node scripts/sense-benchmark.mjs` (main) and `--set holdout` are byte-identical to their approved baseline (main 6/49 auto-correct, 0 auto-wrong; holdout 2/29, 0 auto-wrong); the veto changed no resolver scoring and both outputs are unchanged. Do not reopen resolver scoring without new evidence.

## 9. Manual validation (approved)

Manual semantic and Vietnamese testing passed for: `take place`, `point out`, standalone `space`, `green space`, standalone `roof`, and `green roof`.

---

## Known non-blocking limitations

Recorded so they are not mistaken for regressions. None blocks the current foundation.

- The literal-use veto looks at all of the word's own entry senses (discovery runs before sense resolution), so a literal example for one sense can demote the unit for another, and a genuine idiomatic use of the same words is only offered, not promoted. A false promotion costs more than one extra click.
- A brief intermediate result can flash before some lexical-unit decisions resolve (for example `point` showing before it becomes `point out`).
- Mobile context visibility needs a later visual pass: below the desktop breakpoint the panel stacks under the text, so removing the repeated sentence leaves the context out of sight.
- **Translation quality itself is not benchmarked**, only exact-sense attachment (which sense each Vietnamese string belongs to).
- Unsupported / source-gap vocabulary still exists (`urban heat island`, `move around`, and anything outside MW plus the bounded fallback).
- `air pollution` is a known resolver case: after "to", the resolver offers only verb senses of `air`.
- If the same encountered form appears twice in one sentence, Practice blanks the first occurrence (the saved item stores the form, not its position).
- Old saved items are not migrated to newly available Vietnamese support.

## Superseded rules

These earlier behaviors no longer apply:

- Promoting **every** verified/saveable multi-word unit that spans the click.
- The explicit `Check “…”` suggestion pattern (replaced by `Also here: …`).
- Presenting dictionary candidate #1 as "Likely meaning here" when the resolver is uncertain, or allowing it to be saved unconfirmed.
- A repeated "In this reading" sentence block, and showing an example merely because the dictionary supplied one.
- Offering a curated phrase with no Merriam-Webster evidence, or letting a curated phrase override a real MW exact sense.
- "Saving a different sense belongs in Dictionary" (`docs/PRODUCT.md`): in Reading the learner may choose among the real senses of the resolved target and save the chosen one; Dictionary remains the place to explore beyond that target.
- Practice treating the canonical `word` as the answer to context tasks built from the Reading sentence.
