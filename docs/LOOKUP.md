# Wordly — Reading Lookup & Semantic Target Specification

## Status

**Frozen architecture. Manually tested and approved.** This document is the durable record of how Reading lookup decides what the learner is asking about, and how that one decision flows through Save, My Words, Practice and Vietnamese support.

It supersedes any earlier Reading lookup rule that conflicts with it (see *Superseded rules* at the end). In the documentation hierarchy it is a feature document: it works within `docs/PRODUCT.md` and is not overridden by `docs/DESIGN.md`.

Do not reopen these decisions without new evidence. Behavior changes must keep the regression gates below passing.

**Release state: semantic safety repair pending.** The 2026-11-10 audit found confident wrong meanings, false unit promotions and an explicit-selection blind spot that the gates below did not cover. The nine invariants in section 10 are now part of the contract and `bench:safety` records the known violations. Reading expansion is paused until they are repaired.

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
- **Uncertainty is shown, not hidden.** When the sense of the resolved target is not established, the learner chooses among the real senses of *that target* (Wordly says it is not sure and offers possible dictionary meanings; there is no answer key, so it is never a graded question; see section 10). Dictionary order is never presented as "likely". Nothing can be saved before a sense is chosen. A larger unit that is relevant but not promoted appears as `Also here: …`, one consistent pattern (there is no separate `Check "…"` pattern).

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

## 8b. Authored Context Support (POC; does not change target selection)

A Wordly-authored passage may carry validated pointers to exact senses for a few encounters (`docs/READING.md` section 8). It runs only **after** the clicked target is established by this document's rules, applies only to the plain clicked word (never to a promoted, chosen or multi-word unit), and only while the referenced sense and its source definition are unchanged. It changes nothing about promotion, the resolver, sources or Vietnamese attachment, and any unsupported or stale encounter uses the normal flow. It is a POC, not part of the frozen foundation.

## 9. Manual validation (approved)

Manual semantic and Vietnamese testing passed for: `take place`, `point out`, standalone `space`, `green space`, standalone `roof`, and `green roof`.

---

## 10. Semantic safety invariants (contract; repairs pending)

These nine invariants were accepted after the 2026-11-10 Reading lookup semantic audit (evidence: `benchmarks/semantic-safety/`). They are the contract; the production code does **not** yet satisfy all of them, and the failures are recorded as known rows in `npm run bench:safety`. Repair is a separate set of batches. **Reading expansion and Context Support expansion are paused until they land.**

1. **Learner action is not semantic evidence.** A learner action cannot increase Wordly's semantic confidence. Choosing a candidate may create a *learner-selected sense*; it must NOT turn an uncertain sense into a context-resolved sense.
2. **Explicit text selection is surface intent.** An explicit selection defines the surface span the learner asks about. It does not prove that the whole span is one lexical unit, that a matching dictionary phrase is intended, or that a particular exact sense is correct.
3. **`Meaning here` is reserved** for a contextual meaning with independent support: resolver evidence strong enough under the approved contract, or a human-authored validated exact-sense pointer. A learner's own choice is not sufficient.
4. **One remaining candidate is not contextual confidence.** If filtering leaves one dictionary candidate but contextual evidence is zero, that fact alone is not proof that it is the meaning in the sentence.
5. **Promotion needs sentence compatibility.** A dictionary string match or a phrasal-verb label is not enough to replace the clicked word. Promotion needs evidence that the larger unit is compatible with THIS sentence.
6. **Translation is downstream.** Vietnamese may translate or support the chosen exact English sense. It must never choose, repair, promote or re-rank the English sense.
7. **Uncertain means honest uncertainty.** When Wordly does not know it represents uncertainty rather than confidently teaching a likely-wrong meaning.
8. **Save provenance.** A learner-selected uncertain sense is semantically different from a context-resolved sense, an authored-validated sense and an ordinary Dictionary selection. The persistence model is a later batch.
9. **Practice must not manufacture confidence.** A saved exact sense does not become context-verified because Practice uses it. Practice must eventually preserve the distinction between verified and learner-selected meanings.

**Known violations (confirmed, tracked by `bench:safety` as `known` rows):** invariants 2, 4 and 5 (explicit `farther from` → "Certainly not"; `large` and `tends` resolved with no real contextual support; `harder by`, `grew on`, `live in`, `work in`, `went on` promoted), 1, 3 and 8 (a chooser pick is shown as `Meaning here` and saved with no provenance), and invariant 7 (the chooser can omit the needed sense, as for `counts` and `charges`). Invariant 6 held in the audit: every wrong-sense Vietnamese string belonged to the wrong English sense that was chosen upstream.

**Promotion contract (Batch 2B investigation, no code change).** Promoting a larger unit over a clicked word asserts three separate claims, and a decision must not collapse them: (1) *existence* — the dictionary has the unit; (2) *compatibility* — THIS sentence instantiates it; (3) *necessity* — the clicked word cannot represent the use alone. Today `decideUnitRole` establishes (1) always, (3) only through crude vocabulary-overlap vetoes, and (2) never. Rule 2 (`phrasal-verb`, MW metadata alone) and rule 6 (`no-standalone-support`, absence of adequacy evidence) both promote with no compatibility evidence.

Measured on the safety rows (fixtures, no AI): there is **no deterministic signal in the current architecture that separates a legitimate phrasal promotion (`take place`, `point out`, `lead to`, `build up`, `look for`) from a false one (`grow on`, `live in`, `work in`, `go on`, `hard by`)**. The existing vetoes (word-in-definition, head-retained, shared-meaning, literal-use) fire on legitimate units as often as on false ones (`point out`, `lead to`, `build up`, `look for` would all be demoted), and the resolver rewards particle adjacency equally (`grew` as a plain word gets evidence 2.5 for `grow on`, `lead` gets 3 for `lead to`). Both classes are verb + particle + noun phrase; telling a particle verb from verb + adjunct phrase needs syntax or per-unit authored/example evidence. Do not add word, preposition or threshold exceptions: they would be tuned to the sample. A sound repair needs either (a) a policy decision to promote a phrasal verb only with positive evidence and otherwise offer it (`Also here: …`), accepting one extra click for legitimate phrasal verbs, or (b) a real syntactic signal (a new component, needs approval).

**Batches 2A and 2B are blocked on the same missing capability (decision 2026-11-11).** Explicit-selection safety (a span must not silently become a unit) needs the same instantiation evidence as click promotion, because the five wrong explicit spans are `primary` through the same two shortcuts; gating the explicit path on role alone would fix only `farther from`. A syntactic signal does not help (required particle versus optional adjunct is lexical). The evidence-or-offer policy would stop four frozen `bench:target:strict` rows from promoting (`taken place`, `point out`, `rather than`, `air conditioning`), which needs an explicit decision to amend that contract; that was declined for now, so the six explicit-selection rows and the five promotion rows stay known failures. Do not repair them piecemeal.

**Candidate integrity (Batch 2C, repaired).** Normalisation may organise or deduplicate source data, but must not discard a semantically distinct source sense that contextual resolution needs, unless a source-grounded equivalence rule proves it redundant. MW defines about 6% of entry senses (239 of 3,954 in the fixtures; also phrasal-verb senses) only inside a usage or sense note ("used to describe what often happens…"); `parseSense` returned null for them, so for `tend`, `seem`, `need`, `go`, `rather` and others the resolver never saw the right sense, and a single surviving wrong sense was auto-resolved. They are now kept in `DictionaryEntry.noteSenses` (`src/lib/dictionary/note-senses.ts`). Exact-sense ids are positional over `meanings`, so inserting them there would silently re-number later senses and break saved items: they have their own id namespace (`mw:{word}:{pos}:n{k}`) and every existing id is unchanged (`npm run test:note-senses` proves it over all fixtures). `placeMeanings` is the one place that orders senses and assigns ids for Reading, the Dictionary page and the phrasal-verb lookup. Equivalence rule: identical definition text. An entry with no plain sense keeps its short-definition fallback (which already contains note definitions) and gets no note senses. Vietnamese enrichment still aligns to `meanings`, so note senses have no stored Vietnamese yet. The resolver now attaches the idiom hint whenever the click sits in a listed idiom, not only when the sense was about to be resolved, so growing the candidate set does not drop it.

Consequence measured on the 698-click sweep: 589 clicks identical, 103 only gained candidates, 6 changed (all confident -> honest uncertainty: `tends`, `need`, `needed`, `seem`, `seems`). No confident result was introduced. The re-sweep also found two confident-wrong results the first audit missed (`per cent` -> a money sense, `most affected` -> `not natural or genuine`), the same single-sense zero-evidence mechanism as `large`; they are known rows for the auto-resolution batch.

**Auto-resolution (Batch 2D, repaired). Part-of-speech/form compatibility may rank or filter candidates, but does not by itself establish exact contextual sense confidence.** Best candidate is not a context-resolved sense. The resolver's part-of-speech cues are hand-built, carry no evidence about the sense, and produce confident wrong results as readily as right ones, so a candidate that won only through them is the leading candidate, never `Meaning here`.

- **Rule.** A one-sense part-of-speech group that outranks OTHER groups of the same lookup is resolved only with positive sense evidence (`minEvidence`), like a multi-sense group. Otherwise the outcome is `uncertain` (`weak-sense-evidence`) with the winner ranked first.
- **Candidate preservation.** When such a win is demoted, the groups it outranked stay in the candidate list. Uncertainty must not also discard the sense the learner may need; the plausible-group filter (which uses the same cues) is not applied on this path.
- **Sole candidates are a different class and are unchanged.** If nothing was outranked (a one-sense entry, or only one entry lists the surface form) the sense resolves as before. That behaviour was measured at 66 correct of 67 in the 698-click sweep; its one failure (`per cent`, which MW lists only as a variant of `percent`, so discovery sees weak evidence and no unit forms) is a target/discovery problem and is not repaired through sense confidence.
- **Authored validation is a separate confidence source** and is not affected.
- A frozen positive changed with explicit approval (2026-11-11): `limited green space` used to require `resolved`; it now requires the adjective as the leading candidate with no exact sense claimed. Sweep effect: 10 clicks resolved -> uncertain (2 wrong, 8 correct, each keeping its previous sense as the leading candidate), none the other way, none changed sense.

**Uncertainty and chooser semantics (Batch 2E).** Two durable rules.

- **Learner interaction cannot increase Wordly's semantic confidence.** When the resolver could not decide, the learner's pick is a *learner-selected* sense, not a context-resolved one. `Meaning here` is reserved for a sense Wordly resolved from context or an editor validated (authored Context Support). A pick is shown in a neutral "Your choice" surface that says Wordly could not confirm it from the sentence, and the way back to the unresolved candidates stays. Unresolved candidate selection is not a graded question (there is no answer key), so the chooser does not ask "which fits", and uncertainty never uses success or error colours. `SenseOrigin` (`context-resolved` | `authored` | `learner-selected`, in `session.ts`) travels with the lookup into `SessionMeaning.origin` so provenance is not lost before it can be persisted; curated Reading content carries none. Persisting origin into saved items, My Words and Practice is a later batch: until then a saved learner-selected sense is stored exactly like any other.
- **Presentation limits must not make retained plausible senses inaccessible.** Every candidate the resolver keeps is reachable in the chooser: `rankedChoices` returns all of them (favoured group first, nothing dropped, definitions never rewritten) and `choiceWindow` only decides how many show at once (first 4, then "Show N more meanings" in steps of 8, with focus moved to the first newly shown meaning). The Dictionary link is a reference, not a substitute for hidden meanings. Ranking quality is a separate matter: reachability is the invariant.

**Learner-facing lookup contract (Reading Meaning UX POC 1).** A presentation experiment; no resolver, ranking, filtering, confidence or promotion change.

- **Two states only.** A context-resolved or authored exact sense is shown as `Meaning here`. An unresolved lookup is shown neutrally as `Meanings`, a dictionary-style list of the existing ranked candidate senses. Ranking is order of presentation, not contextual certainty: candidate #1 is not certified for the sentence.
- **Uncertainty is internal semantic state.** It is not announced as "Wordly isn't sure" and is not a graded question; the learner inspects and adds the exact meaning they want. A learner selection does not increase semantic confidence: it keeps the exact source sense id, canonical lemma, encountered surface and encounter sentence, stays `learner-selected` (shown as `Your choice`), and never becomes `Meaning here` or gets Correct/Incorrect semantics.
- **Progressive disclosure is unchanged.** First four ranked candidates, the rest through `Show N more meanings`; every retained candidate stays reachable. Inflected forms use the existing canonical/encountered-form architecture (`learners` -> `learner`, `completing` -> `complete`), with no new morphology heuristics.
- **Recognized forms with no separate definition** (for example `generative`) show the concise message `Listed under “{canonical}”; no separate definition is available.` with the existing canonical-entry navigation. Nothing is invented.
- **Not solved by this POC.** Better lexical fallback for such forms is still unresolved. The POC does not address meaning availability (whether the needed sense is among the candidates) or very large polysemous entries (for example `keeping` retains a very long list; `piece` retains 14). Lookup latency was not examined.

**Save provenance (Batch 2F).** Saving an exact sense records what the learner chose to keep; it does not retroactively prove that Wordly resolved that sense from the Reading context.

- **Where it was lost.** `SenseOrigin` lived only on `SessionMeaning`; `savedItemFor` dropped it and `SavedWordItem` had no field, so the main Practice page (which rebuilds everything from saved items) could not know it.
- **Model.** One optional field, `SavedWordItem.senseOrigin` (`context-resolved` | `authored` | `learner-selected`, defined in `types/dictionary.ts`), written by `savedItemFor` only when the origin is known. Exact sense id, canonical word, encountered form and sentence are unchanged. Saving is idempotent: the first save of an exact sense keeps its recorded origin, and a later save never upgrades a learner-selected item.
- **Backward compatibility.** Absent means UNKNOWN, never context-resolved: `senseOriginOf` returns `"unknown"`. Existing items are not migrated, rewritten or given an origin; learning patches and the late Vietnamese definition preserve whatever is there. Dictionary saves also carry none (they make no contextual claim). Curated Reading content carries none.
- **Only claims change, not learning.** A task that would assert "this is the meaning in this sentence" must not state that as fact for a learner-selected sense: Understand says `You chose this meaning for the sentence.`; the Day 0/Day 2 meaning question asks `Which meaning did you save?` instead of `What does it mean here?`; main Practice asks which meaning the learner saved (or took) in the sentence. Tasks that only retrieve the exact saved sense (meaning-to-word, sentence use, controlled new contexts, fill the blank) make no contextual claim and are unchanged. Scheduling, answer keys, ordering and access do not depend on provenance, and My Words shows no provenance label.
- **Known residual.** Items with unknown origin keep today's wording (nothing is claimed about them either way); they cannot be told apart from older learner picks, and no provenance was fabricated.

**Target layer audit (2026-11-12): variants repaired, unit promotion and explicit selection still blocked.**

- **Variant discovery (repaired, general).** MW lists spaced spelling variants of a defined entry in `vrs` ("per cent" under `percent`, "colour scheme" under `color scheme`). Discovery read only headwords, run-ons and `meta.stems` (a mere mention), so such a variant never formed a unit and the clicked piece was explained alone (`cent` as money). `lookupUnitEvidence` now returns `variants`; each becomes a *defined* unit whose canonical identity is the headword and whose surface stays as written. A variant of a SINGLE-word headword is one word written with a space, so its pieces are not independent words and the unit is promoted (`spelling-variant`); a variant of a multi-word headword goes through the ordinary role rules, exactly like the headword's own spelling. Normalization may connect an encountered surface to a canonical identity only where the source states it. Measured on the captured data: 50 distinct variants, 19 spaced, 1 of a single-word headword; the 698-click sweep changed by exactly one click.
- **Target-confidence capability boundary (implemented 2026-11-12).** Re-audited with MW's own data: MW encodes no syntactic frame on a unit (a phrasal-verb run-on carries only `drp`, `gram`, variants and subject labels) and its examples are too sparse to match a sentence's continuation (attestation of the frame keeps 7 legitimate promotions and 3 wrong ones and drops 5 legitimate ones). MW proves a unit exists; it does not prove THIS sentence instantiates it, and for a unit ending in a preposition the same words in the same order are also ordinary verb + prepositional phrase. **This is a runtime capability boundary, not a claim that such units are invalid:** a candidate Wordly cannot tell apart from ordinary syntax with its source-grounded evidence is never claimed as the primary target. `withinCapability` (`unit-role.ts`, applied once at discovery) demotes any would-be promotion of a unit whose last word is a preposition (`instantiationUndecidable`, basis `instantiation-undecidable`); particle-final units (`point out`, `build up`) and other classes are not widened. Legitimate units in the class (`lead to`, `look for`, `depend on`) are demoted exactly like false matches, remain discovered, and are offered as `Also here`; opening the offer is the learner's deliberate act and resolves the unit's senses as usual.
- **Click.** The clicked constituent stays primary and the unit is offered. **Resolver:** adjacency of a preposition is not evidence either, so a phrase-labelled sense whose phrase ends in a preposition gets no particle bonus and does not penalise the word's plain senses (`particleCountsAsEvidence`); it stays a reachable candidate and can no longer become `Meaning here` (and so be saved) on adjacency alone.
- **Explicit selection keeps its own decision path.** A selection defines the surface the learner wants help with, not a claim that the span is one unit. If it exactly matches a unit in the class (judged by the unit's class, not by the role a click would get) it is not looked up as that unit and does not take its identity: the panel says Wordly cannot tell whether it is one dictionary expression, offers the unit by its dictionary form and keeps `Just one word`. A unit the learner deliberately opens always carries its canonical form (`pickSpan`), so it is never mistaken for a raw selection. No save exception exists: Add saves the target the path produced, with the 2F provenance model.
- **Measured (698 clicks).** 10 promotions became standalone (6 wrong: `went on`, `grow on`, `hard by`, `live in`, `work in` x2; 4 legitimate: `a matter of`, `look for`, `lead to`, `depend on`), all offered; none the other way. The frozen resolver benchmark's `result-in-delays` no longer auto-resolves (still a top-3 candidate, nothing wrong).
- **Authored target validation is a possible later capability, not implemented.** A per-encounter human pointer that a unit IS (or is not) instantiated, kept separate from exact-sense Context Support, could restore automatic promotion for legitimate prepositional units in authored passages (about 3% of clicks would need a decision; it would not help arbitrary text or arbitrary selections). The generic conservative runtime is to be measured first.

**Final semantic safety audit (2026-11-12).** Evidence: `benchmarks/semantic-holdout/` (fresh holdout of 658 clicks on 7 new passages, labelled sample, selection sweeps) and the 698-click design corpus. Result: 0 confident-wrong in the design corpus (73 confident outcomes reviewed) and, after the repairs below, 0 known confident-wrong clicks in the holdout (91 reviewed); NOT safe to resume expansion because explicit selection still claims compositional spans as phrase units (below).

- **Repaired in the audit.** (1) *Opened offers are never claimed:* a unit the learner deliberately opens from `Also here` is a lookup of the unit's meanings, not evidence the sentence uses it, so `outcomeForTarget` (`target-claim.ts`) keeps it a chooser even for a sole candidate (a learner action cannot raise confidence; before this, opening `grew on` showed `Meaning here: become more appealing`). (2) *Hyphen/space collision:* a spaced unit that is also a hyphenated compound (`catch up`/`catch-up`, 40 of 40 captured colliding phrasal verbs) returned only the compound, losing the unit's own senses and leaving a sole wrong candidate; `lookupDictionaryForm` now returns the unit's run-on senses first and the compound after (ids unchanged).
- **Explicit selection establishes the requested surface, not lexical-unit identity (repaired, approved 2026-11-12).** An exact-span MW (or fallback) entry proves the lexical interpretation EXISTS; it does not prove this sentence instantiates it, and the learner's selection adds no confidence. A selection is claimed (a context-resolved sense) only when independent evidence supports the exact-span unit: the unit is primary for a click on at least one of its own words (`discoverSelectionUnits` → `selectionSupported`, using the existing click-role evidence; a spelling variant is exempt, a promoted click is not a selection). Otherwise the exact unit stays directly reachable as a chooser (even with one candidate), the selected surface is kept, nothing is `Meaning here`, the pick is `learner-selected` and saving keeps the exact sense id and that provenance. This also covers a selected span that is merely looked up as written (`not only`, `the only`, `the long-term`). No function-word rule, phrase list or word-specific code (`scripts/selection-claim-check.mjs`, `npm run test:selection-claim`). The frozen `not necessarily` selection expectation (lexical regression K, which asserted automatic resolution and encoded unsupported confidence) was amended with approval; the sense stays available and the replacement asserts the whole chain.
  - Measured (design corpus sweep, 2,298 spans): confident senses on explicit selections 20 distinct (9 known wrong) → 4 distinct (1 known wrong: `more than`). Nine legitimate selections lose automatic confidence (`at home`, `for example`, `green space`, `green roofs`, `artificial intelligence`, `not necessarily`, `something else`, `los angeles`, `at first`); every one stays reachable as a chooser with its unit's own senses. Two of them have no sense for this use in the dictionary inventory (`at home` in `leave their cars at home`, `something else` in `give them something else to use`); the second was a confident-wrong claim before (MW `special or impressive`), which the earlier sweep had counted as a legitimate unit.
  - **Sole-candidate rule for explicit selections (repaired, approved 2026-11-12): target confidence does not create sense confidence.** A supported selection target whose result has one dictionary sense and ZERO positive contextual sense evidence stays a chooser (`supported target + unresolved sense`); the learner's pick is `learner-selected`. Explicit-selection path only: clicks, promoted units and authored Context Support are unchanged. It removed the last four known confident-wrong selection claims (`more than` in the design corpus; `not a`, `more than`, `has been` in the sealed holdout) and demoted 0 legitimate selections. `sel-more-than` is now a permanent guard asserting no confident sense (it does not use `honest`, because a supported target identity is allowed by this invariant). Supported targets on weak click-role evidence (`how can`, `more than`) are still looked up as the unit; their sense is never claimed.
  - Regression found and fixed by the holdout rerun: a promoted click whose unit canonical equals its surface (`wear off`) yields a target without `canonical`, which looked like a raw drag; the rule now excludes promoted clicks (`!promoted`). Click corpora: 0 outcome changes (698 and 658).
- **Correction (2026-11-12).** The audit first reported `make up` / `cut down` as wrong nested promotions. That was an outside-knowledge judgement, not source evidence: MW's own `make up` unit contains the `make up for` sense (`mw:make:verb:62`) and `cut down` contains `use less or do less of something` (`cut down on smoking`). Genuinely nested defined units are essentially absent (1 pair, both already secondary, in 1,356 clicks), so the overlap rule was not implemented and the two rows are positive guards.
- **Repaired: sole candidate contradicted by grammar.** Form filtering keeps only entries whose inflection list names the clicked form (morphology, not grammar): MW lists `funding`, `voting`, `hosting`, `mentoring`, `lobbying`, `tutoring` only under the VERB, so the noun senses were filtered out and the lone verb sense resolved as a sole candidate in a nominal sentence. Grammatical evidence is now a VETO only: senses removed solely by form filtering return as candidates when their part of speech has at least the evidence the resolver needs to choose a group (`minGroupMargin`) and beats every survivor; the result is then ordinary honest uncertainty (it never proves a sense, and it reuses the existing constant). Design corpus: all 44 source-monosemy resolutions preserved (0 false demotions). Residual: when the nominal cue is weaker than that minimum (`tracking`, `pricing`) the noun senses are still not candidates (uncertain, not confident-wrong).
- **Deferred, not release-blocking: cross-reference-only senses** (`railways` -> "Railroad:1"; 32 of 14,688 captured senses) are shown as the meaning. Dictionary source policy is unchanged.
- **Measured.** `Also here` appears on 6.6% (corpus) and 5.8% (holdout) of clicks; 22-24% of offers are false or noisy matches. Legitimate units demoted by the capability boundary: 4/698 and about 13/658 clicks. About 22% of uncertain results drop some senses before the chooser through the plausible-group filter; every retained candidate is reachable, and in the 36-click labelled sample no acceptable sense was lost (rank 1 in 23, never beyond 4).

**Semantic safety benchmark.** `npm run bench:safety` (report), `bench:safety:strict` (red until repaired, never weaken it), `bench:safety:regressions` (fails only on an unexpected failure or a known row that now passes). It reports `TARGET_WRONG`, `UNIT_PROMOTION_WRONG`, `AUTO_SENSE_WRONG`, `EXPLICIT_SELECTION_WRONG`, `CORRECT_SENSE_OMITTED` and `SAVE_SCOPE_WRONG` separately and includes explicit selected spans and paired phrasal-verb positive/negative controls. The 40-row `bench:target:strict` remains a separate, green gate. Rows marked `AUDIT-2026-11-12-FINAL` document failures found by the final audit and keep `bench:safety:strict` red until they are repaired.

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
