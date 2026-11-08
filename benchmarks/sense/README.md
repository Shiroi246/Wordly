# Contextual sense benchmark

Measures how well Reading's contextual resolver (`src/lib/reading/context-sense.ts`)
picks the **exact sense** of a clicked word, and whether it knows when it cannot.
Evaluation only: it never changes resolver behavior.

## Outcomes

| Outcome | Meaning |
| --- | --- |
| `AUTO_CORRECT` | resolver selected the expected exact sense |
| `UNCERTAIN` | resolver declined: evidence too weak (candidates are kept, ranked) |
| `AUTO_WRONG` | resolver selected a different sense. **The failure that matters most.** |

Reported: auto-correct / uncertain / auto-wrong, automatic coverage, accuracy when
auto-resolved, how often an uncertain result still has the expected sense in its
top 3, and what the Reading UI's best-guess adapter shows.

## Resolver V2 in one paragraph

Group candidate senses by lemma + part of speech; score groups with POS cues from
neighbouring words; score senses with evidence from the dictionary's own examples,
definition, grammar frame and phrasal label (words near the click count more; a word
counts once). Resolve only when the winner is ahead of the next sense by
`minSenseMargin` (2) with `minEvidence` (2), and its group is ahead of other groups by
`minGroupMargin` (2). Dictionary order never creates confidence. `SENSE_HINTS` only
reorders candidates. `resolveContextSenseOutcome` returns `resolved | uncertain`;
`resolveContextSense` is the UI adapter (best guess, as before).

## Files

- `cases.ts`: 49 golden cases (main set). Read its header before adding cases.
- `holdout.ts`: 29 held-out cases on other words, written before V2 saw them. Use them
  to check that a threshold change generalizes. Run with `--set holdout`.
- `snapshot.json`, `snapshot-holdout.json`: pinned Merriam-Webster candidates.
- `resolver-v1.ts`: frozen copy of the original resolver (22/49), for comparisons.
- `baseline.json`: V1 results on the main set (**the preserved 22/49 baseline**).
  `baseline-v2.json`: V2 results. `holdout-baseline-v1.json`, `holdout-baseline-v2.json`.
- `../../scripts/sense-benchmark.mjs`, `../../scripts/ts-loader.mjs`: runner and a
  resolve hook so Node can load the TypeScript source (no new dependencies).

## Commands

```
npm run bench:sense                                   # V2, main set, offline, deterministic, free
node scripts/sense-benchmark.mjs --set holdout        # V2 on the held-out words
node scripts/sense-benchmark.mjs --resolver v1        # frozen V1
node scripts/sense-benchmark.mjs --compare benchmarks/sense/baseline.json          # V2 vs V1
node scripts/sense-benchmark.mjs --compare benchmarks/sense/baseline-v2.json       # before/after a change
node scripts/sense-benchmark.mjs --save benchmarks/sense/after.json
node scripts/sense-benchmark.mjs --sensitivity        # threshold grid (run on both sets)
node scripts/sense-benchmark.mjs --min-evidence 1 --sense-margin 1 --group-margin 2
npm run bench:sense:live                              # fresh Merriam-Webster lookups
node scripts/sense-benchmark.mjs --live --update-snapshot [--set holdout]
node scripts/sense-benchmark.mjs --candidates leave remain   # list candidate senses
node scripts/sense-benchmark.mjs --strict             # exit 1 on any AUTO_WRONG
```

The default run replays the real resolver on the pinned snapshot and checks case
integrity (expected id exists and its text is unchanged, the clicked form is in the
sentence, Reading sentences are verbatim in the passage). It needs no network or keys.
`--live` needs `MERRIAM_WEBSTER_API_KEY` (from `.env.local`), makes about one request
per distinct clicked form plus one per resolved lemma, and never calls Anthropic
(the key is removed before any Wordly code runs). Do not run it in builds.

## Before / after a resolver change

1. Run the main set **and** `--set holdout`. A change that helps only the main set
   has probably been fitted to it.
2. `--compare` against the previous results. Exit code 1 = a V1/baseline PASS became
   `AUTO_WRONG` (serious); 2 = case-integrity problem. A PASS becoming `UNCERTAIN` is a
   coverage regression, not a safety one.
3. Accept a change only if auto-wrong stays at 0 on both sets. When accepted, re-save
   the V2 baselines with `--save`.

## Why the thresholds are what they are

Evidence is counted in units of about one shared content word. `--sensitivity` shows,
on both sets, that every setting with a sense margin below 2 produced wrong automatic
answers (1 on the main set, 2 to 3 on the held-out set), while margin 2 produced none.
A margin of 2 means shared evidence (a grammar frame like "usually + to", a common
particle) cancels out and only evidence that discriminates between senses can decide.
The limits found while building V2: bag-of-words overlap with examples coincides by
chance (hence locality weighting and no double counting), and even an exact adjacent
word match can belong to a different usage ("moves around the Sun").

## Limits

- Custom cases partly resemble Merriam-Webster's own examples, which flatters
  example-overlap evidence. The held-out set and a probe of the Reading passage
  (see the Phase A report) are the check on that.
- Reading's curated words and phrases bypass the resolver in the Reading page, so
  they are not measured here.
- Failures are labelled by stage: `lemma-resolution`, `lemma-selection`,
  `pos-handling`, `sense-ranking`; uncertain results by `weak-sense-evidence` or
  `lemma-or-pos-ambiguous`.

## Lexical regression (upstream of the resolver)

`npm run test:lexical` (`scripts/lexical-regression.mjs`) checks the layers *before* sense
ranking against **real captured Merriam-Webster responses** in `benchmarks/lexical/mw-raw.json`:
run-on parsing, form normalisation, candidate-set filtering (homographs, proper headwords),
hyphenated headwords, POS cues and the idiom veto. It is offline and deterministic. A word
missing from the fixture fails loudly; capture it once with `LEXICAL_RECORD=1 npm run test:lexical`
(one live Merriam-Webster call). Never hand-write fixture data.

After changing `DictionaryEntry` (new fields such as `formMatch`, `idioms`, `derivatives`),
refresh the pinned snapshots: `node scripts/sense-benchmark.mjs --live --update-snapshot`
(and `--set holdout`), otherwise the benchmark replays entries without the new fields.
