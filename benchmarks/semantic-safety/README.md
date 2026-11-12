# Semantic Safety benchmark and the 2026-11-10 Reading lookup audit

This folder is the **permanent evidence** behind the semantic safety invariants in `docs/LOOKUP.md` section 10. It does not
depend on any temporary file.

| File | What it is |
|---|---|
| `cases.mjs` | The regression rows. They encode what must NEVER happen to a learner (a wrong confident meaning, a false promotion, a wrong lexical unit for a selection, a hidden correct sense). Rows marked `known` document a confirmed production failure. |
| `mw-captures.json` | Real Merriam-Webster responses the rows need (captured live, not hand-authored, kept only if not already in another fixture). |
| `sweep-2026-11-10.json` | Compact record of the 698-click sweep and the explicit-selection matrix (no raw API responses). |
| `../../scripts/semantic-safety-benchmark.mjs` | The runner (`npm run bench:safety`, `bench:safety:strict`, `bench:safety:regressions`). |

## Gate semantics

- **`bench:safety:strict` is intentionally red** until the repair batches land: the `known` rows fail on current production code.
  Never weaken an expectation to make it green.
- **`bench:safety:regressions`** is the green/red signal for everyday work: it fails only for an UNEXPECTED failure (a row
  without a `known` marker), or a `known` row that now passes (remove its marker).
- The existing `bench:target:strict` (40 rows) is unchanged and must stay green. The two benchmarks are independent.
- Context Support is **not** applied: the foundation must be correct without authored mappings.

## Dimensions (reported separately)

`TARGET_WRONG`, `UNIT_PROMOTION_WRONG`, `AUTO_SENSE_WRONG`, `EXPLICIT_SELECTION_WRONG`, `CORRECT_SENSE_OMITTED`, `SAVE_SCOPE_WRONG`.
Chooser coverage is reported by stage: source/normalized sense -> resolver candidate set (with the sense's rank) -> displayed
top-N (with the part of speech of what is displayed).

Explicit selection is represented by `kind: "select"` rows. The runner mirrors `reading-session.tsx`: an explicit span that a
verified (`defined`) unit spans exactly is looked up as that unit **whatever its role**, which is why the click-only target
benchmark could not see these failures. Selection categories: A verified unit, B compositional span, C overlaps a unit that
context rejects, D no unit, E independent words.

## Audit summary (2026-11-10)

Method: the production pipeline (unit discovery -> promotion -> exact-unit lookup -> resolver) on live Merriam-Webster, no AI
enrichment, one click per token of 4+ letters that is not a stopword, in all four Reading passages
(`urban-transport`, `urban-heat`, `ai-and-learning`, `cities-congestion`).

**698 clicks.**

| Outcome | Clicks | Share |
|---|---|---|
| Uncertain (chooser) | 579 | 83% |
| Resolved with contextual evidence | 28 | 4% |
| Resolved with zero evidence (one candidate left) | 57 | 8% |
| Derived form (no own sense) | 19 | 3% |
| No entry | 12 | 2% |
| Authored (Context Support) | 3 | 0.4% |

Uncertain: 367 weak-sense-evidence, 211 lemma-or-pos-ambiguous, 1 part-of-idiom; 339 have more than 4 candidates and 184 more than 8
(the chooser shows at most 4).

**Confident wrong results** (4 of the 85 auto-resolved clicks, 4.7%): `large` (noun sense), `tends` (wrong sense, the right MW
senses are dropped by normalization), `harder` (promoted to `hard by`), `grew` (promoted to `grow on`).

**Promotion.** 20 promoted clicks, 6 wrong-unit: `went on`, `grew on`, `harder by`, `live in`, `work in`, `works in`. Correct
promotions: `take place`, `air conditioning`, `lead to`, `point out`, `build up`, `look for`, `depending on`, `rather than`, `a matter of`.

**Chooser coverage.** `counts`: the needed sense `mw:count:verb:7` is candidate 15 of 26 and four noun senses are shown. `charges`:
`mw:charge:noun:4` is candidate 2 of 21 and four verb senses are shown.

**Explicit selection.** `farther from` resolves as `far from` = "Certainly not". `harder by`, `live in`, `work in`, `grew on`, `went on`
become the wrong dictionary unit. Honest outcomes (no entry) for compositional spans such as `realistic alternative`, `move farther`,
`went on strike`, `hit harder`. Verified units (`taken place`, `air conditioning`) resolve as intended.

**Why the earlier gates stayed green.** The target benchmark has click rows only and did not include the `cities-congestion`
sentences; the explicit-selection path ignores the role the click path computes; one remaining candidate resolves with zero
evidence; the resolver benchmarks cover 49 and 29 hand-picked cases (auto-wrong 0), which underestimates real-passage risk.
