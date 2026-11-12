# Fresh HOLDOUT semantic audit (2026-11-12)

Evidence for the Final Semantic Safety Audit. It is kept separate from the design evidence in `benchmarks/semantic-safety/`.

| File | What it is |
|---|---|
| `passages.mjs` | Seven realistic Reading-style passages (70 sentences) on new topics, written BEFORE any lookup was run on them and never used to tune a repair. They are not product content. |
| `labels.mjs` | Human labels for a diverse sample of 40 clicks (acceptable sense by definition, part of speech, `ambiguous` where a careful reader cannot pick one). Written before the results were inspected. Human uncertainty is valid evidence. |
| `audit-2026-11-12.json` | Compact results: all 658 holdout clicks, all 698 corpus clicks, the explicit-selection sweep summaries (2,298 + 2,276 spans), the labelled-sample coverage/ranking, and the headline counts. |

Raw Merriam-Webster captures for the holdout (about 540 words) are NOT committed (too large). Re-running needs the project's own MW key (`MERRIAM_WEBSTER_API_KEY`); the unit-level captures that permanent rows depend on are in `benchmarks/semantic-safety/mw-captures.json`.

Rules: never edit a passage to make a result better; never use a holdout sentence to tune production; a holdout failure may become a permanent safety row (documenting the failure), never a special case.
