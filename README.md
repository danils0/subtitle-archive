# Subtitle Archive

A 100% static subtitle archive for movies and television episodes, designed for GitHub Pages.

## Project principles

- Static hosting only — no backend server, database, or runtime upload API.
- Vanilla HTML, CSS, and JavaScript ES modules.
- Subtitle files are stored in `subs/` and indexed by `data/subtitles.json`.
- Visitors can search, filter, preview, and download subtitle files.
- Optional TMDB API v3 metadata enrichment runs client-side and is not required for core functionality.
- Native browser and operating-system UI is preferred; no CSS/JS frameworks or npm runtime dependencies.

## Project status

Planning stage. See [the product and technical specification](docs/SPEC.md). Application code and the implementation task list will be created only after the architectural decisions in that specification are confirmed.

## Repository layout

The planned structure and catalogue schema are documented in [docs/SPEC.md](docs/SPEC.md). Subtitle assets will live under:

- `subs/movies/<movie-slug>/`
- `subs/tv/<series-slug>/season-<NN>/`

## Local preview

Once the static pages are implemented, serve the repository root with any simple static file server. Opening module-based pages directly with a `file://` URL may prevent browser fetches; use an HTTP static server instead.

## Contributions

The contribution workflow is pending confirmation in [docs/SPEC.md](docs/SPEC.md). The archive will accept repository changes through GitHub; the deployed static website will not upload or write files.
