# QA Fixtures

This directory contains synthetic test data only. It is not part of the public archive catalogue and must never be copied into a production deployment.

## Contents

- `subtitles.json`: a schema-version-1 catalogue containing 16 records (one movie and 15 episode subtitle variants).
- `subs/`: the corresponding subtitle assets, arranged with the same relative paths referenced by the fixture catalogue.

The four TV series cover:
- A single season with multiple subtitle variants and an episode without a title.
- Multiple seasons, a Specials group, missing year metadata, and non-sequential episode numbers.
- A Specials-only series.
- Missing and whitespace-only episode titles, multiple variants where a later variant supplies the title, and long unbroken text for narrow viewport checks.

SRT, ASS, and WebVTT files are represented in English, Ukrainian, French, German, Japanese, and Spanish.

## Run the fixtures locally

1. Back up your current `data/subtitles.json` and any existing files under `subs/`.
2. Copy this directory's `subtitles.json` over `data/subtitles.json`.
3. Copy the contents of `tests/fixtures/subs/` into the repository's `subs/` directory, preserving the directory structure.
4. Run the site locally and open the series pages using the slugs listed below.
5. Restore the backed-up catalogue and subtitle files when testing is complete. Do not deploy the fixture catalogue or assets.

Series URLs:
- `series.html?id=subtitle-archive-qa-series`
- `series.html?id=subtitle-archive-qa-multi-season`
- `series.html?id=subtitle-archive-qa-specials`
- `series.html?id=subtitle-archive-qa-edge-cases`

The fixture catalogue deliberately retains normal `subs/...` paths so it passes the same production catalogue validation. The physical files are stored here to keep them isolated from public archive content.

## Expected series coverage

| Series | Expected unique episodes | Expected seasons |
|---|---:|---|
| Subtitle Archive QA Series | 2 | Season 1 |
| The Many Seasons QA Chronicle | 5 | Specials, Season 1, Season 2 |
| Subtitle Archive Specials QA | 3 | Specials only |
| A Very Long Unbroken QA Series Name That Must Wrap Naturally Without Creating Horizontal Overflow | 3 | Season 1, Season 2 |

The multi-season fixture has Season 2 episodes 1 and 10 to verify numeric ordering. The edge-case fixture has two subtitle variants for S02E01; the first has a whitespace-only title and the second supplies the visible title.
