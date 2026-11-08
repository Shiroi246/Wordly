# WiktApi lexical fallback spike

An experiment, **not production code**. Question: when Merriam-Webster (MW) has no independent usable
meaning for a word, can WiktApi (https://api.wiktapi.dev, built on Wiktionary data) supply clean structured
senses? Nothing here is wired into Reading, Dictionary, saving, My Words, Practice or the resolver.

```
node spikes/wiktapi/run.mjs                    # offline, deterministic: five gap cases, exact phrase, two controls
node spikes/wiktapi/capture.mjs "some word"    # capture a real WiktApi response (polite: sequential, paused)
node spikes/wiktapi/capture.mjs --repeat word  # re-request to measure a warm call
node spikes/wiktapi/run.mjs --record-mw        # capture a missing MW word into benchmarks/lexical/mw-raw.json
```

- `capture.mjs`: live capture of `/v1/en/word/{w}` and `/v1/en/word/{w}/definitions`, with timings (`raw/_timings.json`).
- `normalize.mjs`: normalise and filter candidates; every candidate keeps provenance (provider, queried form,
  headword, POS, gloss, tags, qualifiers, topics, source sense id when present, relationship, attribution).
- `route.mjs`: MW first; if MW has no independent usable meaning, WiktApi; otherwise a safe no-result.
  An MW undefined run-on (`uro`) counts as "no independent meaning". An MW defined run-on (`dros`) stops the fallback.
- `cases.mjs`, `run.mjs`: the cases, the expected-sense check, routing invariants.
- `raw/`: real captured WiktApi responses. **They contain Wiktionary text (CC BY-SA 4.0 / GFDL);** decide whether
  to keep them in the repository before any wider use.

Live-schema notes (they differ from the docs example): `/word/{w}` entries have **no `pos` and no language**;
`/definitions` has `pos` and `lang_code` but no `alt_of`, `topics` or `raw_glosses`. The filter therefore joins the two
by index and falls back safely if they ever disagree. No Wordly sense ids are created here.

## MW-gap coverage benchmark

`node spikes/wiktapi/benchmark.mjs` (offline, deterministic; `--review` lists every candidate with its hash).

- `manifest.json`: the frozen benchmark: 20 true MW gaps (A undefined run-ons, B not-found, C compounds) and 7 controls
  that MW already serves. Contexts are verbatim passage sentences; expected concepts are internal wording. It stores no
  provider text; it records whether local raw data exists and when it was captured.
- `judgements.json`: human judgements (which kept candidate carries the expected concept, by short hash; readability by a
  written rubric). Subjective by nature.
- Controls must stop at MW and make **zero** WiktApi requests (checked by counting requests).
- `raw/` is git-ignored (Wiktionary text, CC BY-SA 4.0 / GFDL); keep it local. Re-capture with `capture.mjs`.

Filter changes found by real cases (each has an invariant in `benchmark.mjs`): a domain label may not delete a word's last
sense ("congestion charge"), and a link is verified from the target's own `forms`, not only forms tagged `alternative`.
Known remaining limit: a general word whose ordinary senses all carry a topic label ("commuter" -> transport) still loses
those senses when it also has one unlabelled sense.
