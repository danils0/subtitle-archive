# Subtitle Archive — Product & Technical Specification

**Status:** Static application and repository validation implemented; browser verification remains tracked separately  
**Project:** `danils0/subtitle-archive`  
**Deployment target:** GitHub Pages  
**Runtime:** Static files only; browser-native HTML, CSS, and JavaScript

This document records the product contract, technical constraints, and current repository implementation. A described behavior is not considered browser-verified merely because its markup, source code, or automated structural checks exist. See [Section 11](#11-implementation-and-verification-status) for the distinction between implementation and verification.

## 1. Product goals and constraints

Subtitle Archive is a browsable, searchable public archive of subtitle files. Visitors can discover subtitles manually, inspect a text preview, and download the original file.

### Goals
- Store subtitle assets in this Git repository under `subs/`.
- Publish a static JSON catalogue at `data/subtitles.json`.
- Support films and television episodes.
- Provide useful search, filtering, preview, and direct downloads without a server.
- Optionally enrich entries with TMDB metadata in the visitor's browser.

### Non-goals
- No application server, database, authentication service, or runtime write API.
- No user accounts, upload service, or server-side subtitle conversion.
- No bundler, package manager, npm runtime dependency, or external UI framework.
- No dependency on TMDB for core archive browsing or downloading.

The deployed site is read-only. Adding or changing archive content is a Git operation, not a browser-to-server upload.

## 2. Static architecture and repository layout

### 2.1 Runtime architecture

GitHub Pages serves HTML, CSS, JavaScript modules, JSON, and subtitle files as ordinary static assets. The browser:
1. Loads the relevant HTML page.
2. Fetches `data/subtitles.json` using the Fetch API.
3. Validates, filters, and renders catalogue records locally.
4. Fetches an individual subtitle only when a visitor opens its preview or downloads it.
5. Optionally requests public metadata from TMDB when a client-side API key is configured.

There is no write path from the deployed site to the repository. Catalogue updates are committed to Git together with their subtitle files.

Use repository-relative URLs so the site works under a GitHub Pages project path (for example, `/<repository>/`). Do not assume that the domain root is the project root.

### 2.2 Implemented repository structure

The following is the current repository layout. The optional local `js/config.js` file is gitignored and is not committed.

```text
/
├── index.html
├── movie.html
├── series.html
├── episode.html
├── about.html
├── css/
│   └── styles.css
├── js/
│   ├── config.example.js
│   ├── data.js
│   ├── search.js
│   ├── movie.js
│   ├── series.js
│   ├── episode.js
│   ├── preview.js
│   └── tmdb.js
├── data/
│   └── subtitles.json
├── subs/
│   ├── movies/
│   └── tv/
├── tests/
│   ├── validate_catalogue.py
│   ├── test_validate_catalogue.py
│   └── fixtures/
│       ├── README.md
│       ├── subtitles.json
│       └── subs/
├── docs/
│   ├── SPEC.md
│   └── TASKS.md
├── .github/
│   └── workflows/
│       └── jekyll-gh-pages.yml
├── .gitignore
├── AGENTS.md
└── README.md
```

The production catalogue is currently an empty schema-version-1 catalogue. Synthetic records and subtitle files used for QA are stored separately under `tests/fixtures/`; they are not production archive content.

### 2.3 Subtitle path and naming conventions

- Film files live under `subs/movies/<movie-slug>/`.
- Episode files live under `subs/tv/<series-slug>/season-<NN>/`; season directories use lowercase `season-` plus a two-digit number (for example `season-02`). Use `season-00` for specials.
- Slugs are lowercase ASCII, use hyphens, and remain stable if a display title changes. Include a year in a series slug when needed to distinguish remakes or otherwise ambiguous titles (for example `doctor-who-2005` and `doctor-who-2024`).
- Use the widely recognized `S<NN>E<NN>` episode token in filenames, lowercase in paths (for example `s02e03`). Season and episode numbers are zero-padded to at least two digits.
- Episode filename pattern: `<series-slug>.s<NN>e<NN>.<language>[.<release-slug>].<format>`. The release token is optional when a single language/format variant exists; add a short lowercase release slug when needed to distinguish otherwise colliding variants.
- Examples:
  - `subs/movies/arrival-2016/arrival-2016.en.srt`
  - `subs/movies/arrival-2016/arrival-2016.uk.ass`
  - `subs/tv/dark/season-02/dark.s02e03.en.vtt`
  - `subs/tv/dark/season-02/dark.s02e03.en.web-dl.srt`
  - `subs/tv/dark/season-00/dark.s00e01.en.srt` (special)
- One episode subtitle asset represents one episode. Multi-episode subtitle files and date-based shows without season/episode numbering are outside the initial schema; they require a future explicit schema extension rather than ambiguous filenames.
- Preserve the original subtitle file bytes. Do not silently rewrite, re-encode, or normalize committed source files.
- Each catalogue entry points to exactly one downloadable subtitle asset. Different languages, releases, or formats are separate entries.

## 3. Catalogue data schema

### 3.1 Top-level JSON structure

`data/subtitles.json` is UTF-8 JSON with a versioned top-level object:

```json
{
  "schemaVersion": 1,
  "updatedAt": "2026-12-01",
  "subtitles": [
    {
      "id": "movie-arrival-2016-en-srt",
      "type": "movie",
      "title": "Arrival",
      "year": 2016,
      "language": "en",
      "languageName": "English",
      "format": "srt",
      "file": "subs/movies/arrival-2016/arrival-2016.en.srt",
      "release": "WEB-DL",
      "source": "Community contribution",
      "encoding": "utf-8",
      "addedAt": "2026-12-01",
      "tmdbId": 329865,
      "movie": {
        "slug": "arrival-2016"
      }
    },
    {
      "id": "tv-dark-s02e03-en-srt",
      "type": "episode",
      "title": "Dark",
      "year": 2017,
      "language": "en",
      "languageName": "English",
      "format": "srt",
      "file": "subs/tv/dark/season-02/dark.s02e03.en.srt",
      "release": "WEB-DL",
      "source": "Community contribution",
      "encoding": "utf-8",
      "addedAt": "2026-12-01",
      "tmdbId": 70523,
      "series": {
        "slug": "dark"
      },
      "season": 2,
      "episode": 3,
      "episodeTitle": "Ghosts"
    }
  ]
}
```

The example illustrates the schema only; its sample records and values are not current production catalogue entries.

### 3.2 Field definitions and validation

| Field | Type | Required | Rules |
|---|---|---:|---|
| `schemaVersion` | integer | Yes | Initially `1`; increment only for incompatible schema changes |
| `updatedAt` | ISO date string | Yes | Date the catalogue was last changed |
| `subtitles` | array | Yes | One object per subtitle file |
| `id` | string | Yes | Stable, unique identifier |
| `type` | string | Yes | `movie` or `episode` |
| `title` | string | Yes | Film or series display title |
| `year` | integer | Recommended | Original release year of the film or series |
| `language` | string | Yes | BCP 47 language tag where possible (for example `en`, `uk`, `pt-BR`) |
| `languageName` | string | Recommended | Human-readable language label |
| `format` | string | Yes | `srt`, `ass`, or `vtt`; must match the file extension |
| `file` | string | Yes | Repository-relative path to the subtitle asset |
| `release` | string | No | Release/source label supplied by the contributor |
| `source` | string | No | Attribution or provenance note |
| `encoding` | string | No | Known encoding label; omit if unknown |
| `addedAt` | ISO date string | Yes | Date the record entered the archive |
| `tmdbId` | integer | No | TMDB movie or TV identifier |
| `movie` | object | For movies | Contains stable `slug` |
| `series` | object | For episodes | Contains stable `slug` |
| `season` | integer | For episodes | Season number; specials may use season 0 |
| `episode` | integer | For episodes | Episode number within the season |
| `episodeTitle` | string | No | Episode display title |

Unknown optional fields should be ignored by clients. Invalid records should be reported and excluded from rendering without preventing the rest of the catalogue from loading.

### 3.3 Integrity rules

- Every `id` is unique.
- Every `file` path is unique and points to a file committed in the repository.
- Paths are relative, normalized with forward slashes, and must not contain traversal segments such as `..`.
- `format` must be one of the supported extensions and agree with the path extension.
- `type: "movie"` requires `movie.slug` and must not contain episode numbering.
- `type: "episode"` requires `series.slug`, `season`, and `episode`.
- A subtitle variant is represented by a separate record, not by an array of files in one record.
- Keep the JSON human-readable and consistently formatted. Page-specific display ordering is handled by the client-side page modules.

## 4. Pages and user flows

The repository contains five static HTML pages. Each page loads its own ES module; shared catalogue, preview, and optional metadata behavior is implemented in shared modules.

### 4.1 `index.html` — Home, search, and browse

Primary entry point.

**Visitor flow**
1. Enter a title, subtitle language, release label, or other searchable text.
2. Optionally refine results with media type, language, and format filters.
3. Review the matching subtitle records and their metadata.
4. Open the corresponding film or series/episode detail page.

**Implemented page structure**
- Semantic `header`, `nav`, `main`, `search`, `form`, and `fieldset` elements.
- Native `input type="search"`, `select`, `datalist`, and submit/reset buttons.
- A results table with a live result-count output and a status region.
- Client-side search and filtering; no search service or backend is used.

### 4.2 `movie.html` — Film detail

The page reads a stable movie slug from the query string (for example `?id=arrival-2016`) and selects matching `type: "movie"` records.

It displays the film title/year and subtitle variants, with preview and original-file actions. Optional TMDB information is secondary. A missing or invalid identifier produces a not-found/status message.

The page uses semantic headings, a definition list for metadata, and a list of subtitle variants.

### 4.3 `series.html` — TV series detail

The page reads a stable series slug (for example `?id=dark`) and selects matching episode records. Records are grouped by season and episode, with links to the corresponding `episode.html` page.

Native `<details>` and `<summary>` elements provide season disclosure. The initial open/closed state depends on the number of seasons; visitors retain native, independent disclosure interaction.

### 4.4 `episode.html` — Episode detail

The page reads series slug, season, and episode identifiers from the query string (for example `?series=dark&season=2&episode=3`). It displays episode context and subtitle variants, provides a link back to the series page, and exposes preview and original-file actions.

### 4.5 `about.html` — About and contribution guidance

Explains supported formats, archive conventions, provenance expectations, and the GitHub pull-request contribution process. It links to the repository and specification. It does not provide an upload form or write access to the repository.

### 4.6 Shared preview interaction

- Detail pages use the native `<dialog>` element for subtitle text preview.
- The dialog provides a heading, subtitle metadata, status feedback, conditional decoding recovery controls, preview text, and a native close action.
- Use `<pre>` to display decoded subtitle text as plain text, never as HTML.
- Keep source paths and low-level decoder diagnostics internal; do not expose them in the visitor-facing preview.
- Keep the manual encoding selector hidden during normal operation. Show a short explanation and selector only when automatic decoding fails and manual recovery is applicable.
- Downloads link directly to the original static subtitle asset. Previewing must not rewrite the source file.

## 5. Native UI and visual principles

The interface relies on browser- and operating-system-native rendering:
- Semantic HTML5 elements and standard controls are preferred over custom widgets.
- Use a system font stack and a small amount of CSS for layout, spacing, readable line lengths, and responsive flow.
- Declare `color-scheme: light dark` so native controls can follow the browser/OS preference.
- Do not use `appearance: none` or replace native controls with custom-drawn controls.
- Avoid CSS frameworks, icon libraries, animation libraries, and unnecessary decorative effects.
- Ensure controls have visible labels, keyboard access, and sensible focus behavior.
- Keep core archive content usable when optional JavaScript metadata requests fail.

## 6. Client-side mechanics

### 6.1 Catalogue loading and validation

The shared data module fetches `data/subtitles.json` with a project-relative URL. It checks the response, parses JSON, verifies the schema version, and validates catalogue structure and record fields before the pages render records.

The repository-level Python validator is a separate development/CI safeguard. It validates both the production catalogue and the committed QA fixture catalogue against their permitted asset roots. It does not replace browser-side validation.

If catalogue loading fails, pages should show an actionable error rather than silently presenting an empty catalogue as a successful load.

### 6.2 Search and filtering

All catalogue search and filtering run locally in the visitor's browser:
- Normalize user input and searchable fields consistently, trim whitespace, and compare case-insensitively.
- Search title, year, language tag/name, release, format, and episode title/number where present.
- Apply active filters as an AND combination (for example, type AND language AND format).
- Treat an empty search term or unselected filter as no restriction.
- Update results and the result count on input/change without reloading the page.
- Keep result ordering deterministic and show a useful no-results state.
- Build result DOM using safe DOM APIs and `textContent`; never inject catalogue or subtitle content through `innerHTML`.

Search remains a client-side catalogue scan. Do not add a search service or index backend.

### 6.3 Subtitle preview, decoding, and normalization

The original file remains unchanged in Git and is downloaded as stored. Preview is a browser-side text operation:

1. Fetch the selected file as an `ArrayBuffer`.
2. Detect a Unicode byte-order mark (UTF-8, UTF-16LE, or UTF-16BE) and decode accordingly.
3. If there is no BOM, use the catalogue's optional `encoding` hint when present.
4. Otherwise attempt strict UTF-8 decoding. If it fails, do not claim that the encoding has been reliably detected. Offer a small manual encoding selector for likely alternatives (for example Windows-1252, Windows-1251, Shift_JIS, EUC-KR, or GB18030) where supported by the browser's `TextDecoder`.
5. If a selected decoder is unsupported, report that clearly. Do not silently substitute corrupted text.
6. Normalize line endings for display only (`CRLF` and `CR` to `LF`), remove a leading decoded BOM if one remains, and preserve subtitle timing and text content.
7. Render as plain text in `<pre>`; do not interpret subtitle markup as HTML.

Browser APIs do not provide a universal, dependable automatic legacy-encoding detector. Heuristic detection can be ambiguous, especially for single-byte encodings. Therefore an encoding hint or user override is more reliable than pretending to infer every file's charset.

### 6.4 Format handling

- **SRT:** Preview the decoded file as plain text. Preserve timestamps and cue numbering.
- **ASS/SSA:** Preview as plain text, including script metadata and dialogue lines. Do not attempt to render advanced styling.
- **WebVTT:** Preview as plain text, preserving cue timestamps and optional cue metadata.
- Unsupported or malformed content should produce a readable error while leaving the original download available.

No client-side conversion or rewriting of the source file is part of the baseline.

### 6.5 Optional TMDB API v3 integration

TMDB enrichment is optional and must never block archive use.

- `js/config.example.js` documents the expected configuration shape; a local `js/config.js` may hold a TMDB v3 API key and is excluded from Git.
- The browser requests TMDB only when a key is configured and a record has a valid `tmdbId`.
- Use the appropriate movie or TV endpoint according to record type.
- Request only fields needed for display (for example overview, poster path, genres, and release/first-air date).
- Handle rate limits, network errors, missing IDs, and invalid keys gracefully; fall back to catalogue fields.
- Never put a secret server credential in client-side code. A TMDB API key shipped to a browser is public to visitors and can be copied; use only a key intended for client-side use and configure its domain restrictions where available.
- Respect TMDB's current attribution and image usage requirements. Keep TMDB attribution visible wherever its data/images are used.
- Do not persist TMDB responses in a database. Any browser cache is optional and must not become a source of truth.

## 7. GitHub-native submission workflow

The static website cannot accept uploads directly into the repository. Pull Requests are the primary contribution method. A contribution must include both the subtitle asset and its matching catalogue record in the same change.

1. Fork or branch the repository.
2. Add the subtitle file under the correct `subs/` directory, following the path and filename conventions.
3. Add exactly one matching record to `data/subtitles.json`.
4. Check provenance, permissions, metadata, unique identifiers, file paths, and format consistency.
5. Run the catalogue validator and its unit tests (see Section 10).
6. Commit both the subtitle asset and catalogue change, then open a pull request against `main`.
7. Address review feedback before merging.

The About page provides these contribution instructions. There is no browser upload helper, GitHub Issue submission form, or client-side GitHub write integration. No option should embed a GitHub token in client-side JavaScript.

## 8. Accessibility, reliability, and security

- Use semantic landmarks, heading order, labels, descriptive link text, and keyboard-operable controls.
- Announce result-count and loading/error changes using suitable live-region semantics.
- Treat catalogue fields and subtitle text as untrusted input. Render text with `textContent`, never execute it, and never inject it as HTML.
- Validate file paths before constructing fetch URLs; allow only expected `subs/` paths and supported extensions.
- Do not accept arbitrary external URLs as subtitle paths.
- Avoid logging API keys or full subtitle contents.
- Keep the core site functional if TMDB, preview fetching, or optional browser features fail.
- Provide meaningful empty, loading, not-found, and error states.

## 9. Deployment and maintenance

The GitHub Actions workflow is `.github/workflows/jekyll-gh-pages.yml`.

- Validation runs for pull requests targeting `main`, pushes to `main`, and manual workflow dispatch.
- The validation job runs `python tests/validate_catalogue.py` and `python -m unittest discover -s tests -p "test_*.py"`.
- The packaging job depends on successful validation.
- Pull-request runs validate but skip packaging and deployment.
- The Pages artifact excludes `tests/`, so fixture catalogues and assets are not published.
- A push to `main` is deployed only after validation and packaging succeed.
- Deployment uses the existing GitHub Pages Actions flow; no application build step or runtime dependency is required.

The validator checks:
- JSON parsing, top-level structure, and supported schema version.
- Required fields, value types, dates, and record-specific movie/episode fields.
- Unique record identifiers and subtitle paths.
- Supported formats and matching filename extensions.
- Safe repository-relative paths and containment within the permitted asset root.
- Existence of production assets under `subs/` and fixture assets under `tests/fixtures/`.
- Separation of production records/assets from QA fixture records/assets.
- Documented movie and episode directory/filename conventions without silently adding new catalogue requirements.

The validator uses only Python's standard library and is a development-time tool. Python is not a website runtime dependency. It must not modify catalogue data or subtitle assets.

Run the checks from the repository root with Python 3.10 or later:

```sh
python3 tests/validate_catalogue.py
python3 -m unittest discover -s tests -p "test_*.py"
```

### 9.1 QA fixtures

Synthetic QA data is stored only under `tests/fixtures/`:
- `tests/fixtures/subtitles.json` is an isolated schema-version-1 catalogue.
- `tests/fixtures/subs/` contains its corresponding subtitle assets.
- `tests/fixtures/README.md` documents the fixture scenarios, expected series coverage, local activation, and restoration procedure.

The fixture catalogue and assets are for development and manual page checks only. They must not be copied into production paths in a committed change and must never be included in the deployed Pages artifact. The validator checks the production/fixture boundary.

## 10. Confirmed architectural decisions

1. **Static hosting:** GitHub Pages serves static assets only. There is no application backend, database, authentication, or browser-to-repository write path.
2. **Runtime stack:** Vanilla HTML, CSS, and JavaScript ES modules. No bundler, package manager, npm runtime dependency, or external UI framework.
3. **Native interface:** Prefer semantic HTML and native browser/OS controls. CSS is limited to layout, spacing, readability, and responsive flow; do not replace native controls with custom widgets.
4. **Catalogue granularity:** One JSON record per subtitle file. Language, format, and release variants are separate records.
5. **Submission workflow:** Pull Requests are the primary contribution path. A PR must include the subtitle asset and its matching catalogue record in the same change.
6. **TV episode identity and paths:** Use `subs/tv/<series-slug>/season-<NN>/` directories and the lowercase `s<NN>e<NN>` filename token. Season 00 is reserved for specials. Each initial catalogue record represents one episode subtitle file.
7. **QA isolation:** Synthetic catalogues and subtitle assets live under `tests/fixtures/` and are excluded from deployment.
8. **Repository validation:** Python standard-library validation and unit tests must pass before the Pages artifact can be packaged and deployed.
9. **Optional metadata:** TMDB enrichment remains client-side and optional. Core archive behavior must not depend on it.

## 11. Implementation and verification status

This section distinguishes repository implementation from checks that still require a human-operated browser or assistive technology.

| Area | Repository status | Verification boundary |
|---|---|---|
| Five static pages and their page modules | Implemented | Runtime behavior still requires browser checks |
| Shared catalogue loading and client-side validation | Implemented | Network/error states should be exercised in a browser |
| Search form, filters, results table, and result status | Implemented | Search combinations and responsive behavior require browser checks |
| Movie, series, and episode navigation | Implemented | Representative production and fixture routes require browser checks |
| Native subtitle preview dialog and decoding recovery UI | Implemented | Encoding matrix, focus behavior, and Escape handling require browser checks |
| Optional TMDB integration | Implemented | Configured, unconfigured, and failed-request cases require browser checks |
| Python catalogue/asset validator | Implemented | Run the validator against the current checkout |
| Python validator unit tests | Implemented | Run the unittest command and confirm the test result |
| GitHub Actions validation and deployment gate | Implemented in workflow | Confirm actual workflow runs in GitHub Actions |
| Fixture exclusion from Pages artifact | Configured in workflow | Confirm the packaged artifact/deployment contents |
| Responsive layout, native light/dark appearance, and accessibility | CSS/semantic implementation exists | Must be checked at representative viewport sizes and with keyboard/screen reader use |

Automated validation does not prove browser rendering, responsive behavior, accessibility announcements, encoding compatibility, or successful live deployment. Record those as verified only after the relevant manual checks have actually been performed. Any behavior not tested remains unverified.
