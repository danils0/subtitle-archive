# Subtitle Archive

A 100% static subtitle archive for movies and television episodes, designed for GitHub Pages.

## Project principles

- Static hosting only — no backend server, database, authentication service, or runtime upload API.
- Vanilla HTML, CSS, and JavaScript ES modules.
- Subtitle files are stored in `subs/` and indexed by `data/subtitles.json`.
- Visitors can search, filter, preview, and download subtitle files.
- Optional TMDB API v3 metadata enrichment runs client-side and is not required for core functionality.
- Native browser and operating-system UI is preferred; no CSS/JS frameworks or npm runtime dependencies.
- The deployed website is read-only. Archive changes are made through Git.

## Project status

The product and technical architecture is confirmed, and the implementation plan is documented in [docs/TASKS.md](docs/TASKS.md). Development proceeds one task at a time according to that plan and [docs/SPEC.md](docs/SPEC.md).

## Repository layout

The planned application structure and catalogue schema are documented in [docs/SPEC.md](docs/SPEC.md).

Subtitle assets are organized under:

- `subs/movies/<movie-slug>/`
- `subs/tv/<series-slug>/season-<NN>/`

The public catalogue is maintained in `data/subtitles.json`. Each catalogue record represents one subtitle file.

## Local preview

Once the static pages are implemented, serve the repository root with any simple static file server. Opening module-based pages directly with a `file://` URL may prevent browser fetches; use an HTTP static server instead.

## Contributions

Pull Requests are the primary contribution method. A contribution must include both the subtitle asset in the appropriate `subs/` directory and its matching record in `data/subtitles.json` in the same change.

The deployed static website does not upload files or modify the repository. Contributors should follow the file naming, metadata, provenance, and validation requirements in [docs/SPEC.md](docs/SPEC.md).