# Subtitle Archive — Product & Technical Specification

**Status:** Architecture confirmed — ready for implementation planning  
**Project:** `danils0/subtitle-archive`  
**Deployment target:** GitHub Pages  
**Runtime:** Static files only; browser-native HTML, CSS, and JavaScript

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
3. Filters and renders catalogue records locally.
4. Fetches an individual subtitle only when a visitor opens its preview or downloads it.
5. Optionally requests public metadata from TMDB when a client-side API key is configured.

There is no write path from the deployed site to the repository. Catalogue updates are committed to Git together with their subtitle files.

Use relative URLs for repository assets so the site works when deployed under a GitHub Pages project path (for example, `/<repository>/`). A single small configuration module may define the site base path if needed; avoid assuming the domain root is the project root.

### 2.2 Proposed directory structure

```text
/
├── index.html                 # Search and browse landing page
├── movie.html                 # Film detail and its subtitle list
├── series.html                # TV series detail and season/episode navigation
├── episode.html               # Episode detail and its subtitle list
├── about.html                 # Archive information and contribution guidance
├── css/
│   └── styles.css             # Minimal layout and spacing only
├── js/
│   ├── config.example.js      # Documented optional configuration template
│   ├── config.js              # Local TMDB key; gitignored; optional
│   ├── data.js                # Catalogue loading and validation
│   ├── search.js              # Client-side search and filters
│   ├── preview.js             # Subtitle loading, decoding, and preview
│   └── tmdb.js                # Optional TMDB metadata client
├── data/
│   └── subtitles.json         # Canonical public catalogue
├── subs/
│   ├── movies/
│   │   └── <movie-slug>/
│   │       └── <subtitle-file>
│   └── tv/
│       └── <series-slug>/
│           └── season-<NN>/
│               └── <subtitle-file>
├── docs/
│   └── SPEC.md
├── .gitignore
├── README.md
└── AGENTS.md
```

This is a proposed layout, not a commitment to create application files in this planning step. `docs/TASKS.md` and application code are intentionally deferred until the decisions below are confirmed.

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

The example illustrates the proposed shape; values are illustrative, not actual archive entries.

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

Unknown optional fields should be ignored by clients. Invalid records should be reported in the developer console and excluded from rendering without preventing the rest of the catalogue from loading.

### 3.3 Integrity rules

- Every `id` is unique.
- Every `file` path is unique and points to a file committed in the repository.
- Paths are relative, normalized with forward slashes, and must not contain traversal segments such as `..`.
- `format` must be one of the supported extensions and agree with the path extension.
- `type: "movie"` requires `movie.slug` and must not contain episode numbering.
- `type: "episode"` requires `series.slug`, `season`, and `episode`.
- A subtitle variant is represented by a separate record, not by an array of files in one record.
- Catalogue records are sorted consistently (the final sort policy can be chosen during implementation).

## 4. Pages and user flows

### 4.1 `index.html` — Home, search, and browse

Primary entry point.

**Visitor flow**
1. See a search field and a catalogue summary.
2. Enter a title, subtitle language, release label, or other searchable text.
3. Refine results with filters.
4. Select a result to open the corresponding film or series/episode detail page.
5. Preview or download a subtitle from the detail page.

**Native HTML elements**
- `<header>`, `<nav>`, `<main>`, `<section>`, and `<footer>` for semantic page structure.
- `<form>` and `<input type="search">` for title/text search.
- `<label>` with native `<select>` controls for media type, language, and format filters.
- `<datalist>` for optional title suggestions, populated from the loaded catalogue.
- `<button type="reset">` to clear filters.
- `<output>` for the result count and `<progress>` only for an actual loading operation.
- `<ul>` or `<table>` for results, depending on the final responsive content layout.

### 4.2 `movie.html` — Film detail

The page reads a stable movie slug from the query string (for example `?id=arrival-2016`) and selects all matching `type: "movie"` records.

Show the film title/year, optional TMDB metadata, and a list of subtitle variants. Each variant exposes language, format, release, preview, and download actions. A missing or invalid identifier produces a clear not-found message and a link back to the home page.

Use semantic headings, `<dl>` for metadata, and `<table>` with `<caption>` and `<thead>`/`<tbody>` for subtitle variants when tabular comparison is useful.

### 4.3 `series.html` — TV series detail

The page reads a stable series slug (for example `?id=dark`) and selects all matching episode records. Group records by season, then by episode. Provide links to the corresponding `episode.html` page.

Use `<details>` and `<summary>` for collapsible season groups, with headings and lists/tables for episodes. Do not require JavaScript just to expose the basic semantic structure after data has loaded.

### 4.4 `episode.html` — Episode detail

The page reads series slug, season, and episode identifiers from the query string (for example `?series=dark&season=2&episode=3`). It displays episode context and subtitle variants for that episode. Provide a link back to its series page and a home-page link.

### 4.5 `about.html` — About and contribution guidance

Explain supported formats, archive conventions, attribution expectations, and the GitHub-native contribution process. Include a link to the repository and contribution instructions. No account or upload form is implied.

### 4.6 Shared preview interaction

- Use native `<dialog>` for an optional modal preview, opened by a clearly labelled button and closed by its close button or Escape.
- Include a non-modal fallback link to open/download the original subtitle file if dialog support is unavailable.
- Use `<pre>` for readable subtitle text; use `<code>` inside it where appropriate. Render subtitle content as plain text, never as HTML.
- Show the subtitle language and format as secondary metadata, separate from the primary preview heading and text.
- Keep source paths and decoder diagnostics internal; do not display them in the visitor-facing preview.
- Keep the manual encoding selector hidden during normal operation. Show a short, understandable explanation and the selector only when automatic text decoding fails and manual recovery is applicable.
- Keep download as a direct link to the original static file with the `download` attribute where browser behavior permits.

## 5. Native UI and visual principles

The interface must rely on browser and operating-system native rendering:
- Semantic HTML5 elements and standard controls are preferred over custom widgets.
- Use a system font stack and a small amount of CSS for layout, spacing, readable line lengths, and responsive flow.
- Declare `color-scheme: light dark` so native controls can follow the browser/OS preference.
- Do not use `appearance: none` or replace native controls with custom-drawn controls.
- Avoid CSS frameworks, icon libraries, animation libraries, and unnecessary decorative effects.
- Ensure all controls have visible labels, keyboard access, and sensible focus behavior.
- Keep content usable when optional JavaScript metadata requests fail.

## 6. Client-side mechanics

### 6.1 Catalogue loading and validation

A small ES module fetches `data/subtitles.json` with a relative URL. Check `response.ok`, parse JSON, verify `schemaVersion`, and validate the top-level structure and required fields before rendering. Cache the parsed catalogue in memory for the current page session; do not introduce persistent storage unless separately approved.

If loading fails, show an actionable error with a retry option. Do not silently present an empty catalogue as if loading succeeded.

### 6.2 Search and filtering

All catalogue search and filtering run locally in the visitor's browser:
- Normalize user input and searchable fields with Unicode normalization (`NFKC` or a documented conservative normalization policy), trim whitespace, and compare case-insensitively.
- Search title, year, language tag/name, release, format, and episode title/number where present.
- Apply active filters as an AND combination (for example, type AND language AND format).
- Treat an empty search term or unselected filter as no restriction.
- Update results and `<output>` count on input/change without reloading the page.
- Keep a deterministic sort order and show a useful no-results state.
- Build result DOM using safe DOM APIs and `textContent`; never inject catalogue or subtitle content through `innerHTML`.

For larger catalogues, debounce text input modestly; do not add a search service or index backend. A simple linear scan is the baseline and should be measured before introducing more complexity.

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
- **ASS/SSA:** Preview as plain text, including script metadata and dialogue lines. Do not attempt to render advanced styling in the first version.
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

The static website cannot accept uploads directly into the repository. The canonical submission process must result in a Git commit containing both the subtitle asset and its catalogue record.

### Option A — Direct Git commit or pull request (recommended baseline)

A contributor forks or checks out the repository, adds the subtitle file in the correct `subs/` directory, adds its record to `data/subtitles.json`, and opens a pull request. The maintainer reviews file validity, path, metadata, licensing/provenance, and catalogue consistency before merging.

Advantages: native Git history, reviewable binary/text changes, no service credentials in the website, no backend, and a clear audit trail. Direct commits to the main branch can be reserved for trusted maintainers.

### Option B — Static contribution helper that opens a pre-filled GitHub Issue

A form on `about.html` can collect metadata and construct a pre-filled GitHub new-issue URL using GitHub's issue template/query parameters. It can include the proposed title, language, format, release, and instructions for attaching or linking a file. The form does not upload the file or edit the repository. A maintainer or contributor still creates a branch/PR and commits the file and JSON entry.

Advantages: low-friction metadata collection with no credentials. Limitation: an Issue is a request, not an upload or automatic catalogue update; URL length and GitHub's attachment workflow constrain what can be prefilled.

### Option C — GitHub web UI contribution

A contributor uses GitHub's web interface to upload a subtitle file and edit the JSON catalogue, preferably on a branch and through a pull request. This is the simplest path for non-technical contributors who already have GitHub access, but editing the JSON manually is error-prone without a template and review checklist.

No option should embed a GitHub token in client-side JavaScript. No option turns GitHub Pages into a writable file store.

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

- Publish the repository using GitHub Pages from the agreed branch and directory (typically the root of the default branch).
- All links and fetches must work from a project-site base path, not only from a custom domain root.
- A catalogue update and its referenced subtitle file should land in the same reviewed commit/PR.
- Review JSON validity, unique IDs, file existence, allowed extensions, and schema consistency before merging.
- Keep the catalogue human-readable and deterministically formatted to make Git diffs reviewable.
- No build step is required.

## 10. Confirmed architectural decisions

1. **Catalogue granularity:** One JSON record per subtitle file. Language, format, and release variants are separate records.
2. **Submission workflow:** Pull Requests are the primary contribution path. A PR must include the subtitle asset and its matching catalogue record in the same change.
3. **TV episode identity and paths:** Use `subs/tv/<series-slug>/season-<NN>/` directories and the lowercase `s<NN>e<NN>` filename token. Season 00 is reserved for specials. Each initial catalogue record represents one episode subtitle file.
