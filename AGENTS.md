# Repository Guidance

## Project constraints

- This repository is a 100% static website hosted on GitHub Pages.
- Do not add backend servers, databases, serverless write APIs, or runtime upload services.
- Use semantic HTML5, CSS3, and modern vanilla JavaScript ES modules.
- Do not add bundlers, npm runtime dependencies, or external CSS/JS frameworks.
- Prefer native browser controls and rendering. Do not use `appearance: none` or replace native form controls with custom widgets.
- Keep CSS minimal: system fonts, native light/dark color scheme, basic layout, spacing, and responsive behavior.
- Subtitle files belong in `subs/`; the public catalogue belongs in `data/subtitles.json`.
- Keep optional TMDB configuration in local `js/config.js`; never commit that file.

## Source of truth and workflow

1. Read `docs/SPEC.md` and `docs/TASKS.md` before making implementation changes, when those files exist.
2. Follow the confirmed architectural decisions in `docs/SPEC.md`. If a decision is unresolved, stop and ask rather than silently choosing.
3. Work strictly one requested step at a time. Do not implement future phases or create additional deliverables without approval.
4. Do not create `docs/TASKS.md` until the user has answered the decisions required by `docs/SPEC.md`.
5. Keep code, comments, documentation, and commit messages in English. Communicate with the project owner in Ukrainian.

## Implementation standards

- Preserve original subtitle files; do not rewrite their encoding or line endings as part of preview handling.
- Treat catalogue values and subtitle contents as untrusted text. Use safe DOM APIs and `textContent`; do not inject untrusted values with `innerHTML`.
- Validate catalogue structure, unique IDs, supported formats, and repository-relative file paths.
- Keep archive browsing and downloads usable when TMDB is unavailable or unconfigured.
- Ensure project-relative paths work under a GitHub Pages repository base path.
- Avoid unnecessary dependencies and build steps.
- Do not invent catalogue records or claim a subtitle asset exists unless it is present in the repository.
