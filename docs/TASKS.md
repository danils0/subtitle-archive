# Subtitle Archive — Implementation Task Plan

**Status:** Ready for implementation  
**Source of truth:** `docs/SPEC.md`  
**Execution rule:** Complete tasks in order, one approved step at a time. Do not start a later task until the current task has been reviewed and explicitly approved.

## 1. Working rules

- Follow the architecture, data schema, naming conventions, security requirements, and confirmed decisions in `docs/SPEC.md`.
- Before every implementation change, read both `docs/SPEC.md` and this file.
- Work only on the task explicitly requested by the project owner. Do not implement multiple tasks or phases in one step.
- Keep HTML, CSS, JavaScript, documentation, comments, and commit messages in English. Project communication remains Ukrainian.
- Use only vanilla HTML5, CSS3, and modern JavaScript ES modules.
- Do not introduce a backend, database, runtime upload API, bundler, package manager, npm runtime dependency, or external UI framework.
- Prefer semantic HTML and native browser controls. Keep CSS minimal and never use `appearance: none`.
- Preserve original subtitle files byte-for-byte. Preview processing must not modify source assets.
- Treat catalogue data and subtitle contents as untrusted input. Use safe DOM APIs and `textContent`; do not inject untrusted strings with `innerHTML`.
- Keep all site paths compatible with GitHub Pages project-site deployments.
- Do not invent catalogue entries or reference subtitle files that are not committed.
- If implementation reveals a conflict or an unresolved architectural decision, stop and ask before changing the specification.

## 2. Delivery sequence

### Phase 0 — Repository and implementation baseline

#### Task 0.1 — Verify the repository baseline
**Scope**
- Inspect the existing repository structure and current branch.
- Re-read `docs/SPEC.md`, `docs/TASKS.md`, `AGENTS.md`, and `README.md`.
- Confirm the existing ignore rules and that no secret configuration is tracked.

**Acceptance criteria**
- The existing planning documents agree with the confirmed architecture.
- No application implementation is changed in this task.
- Any discrepancy is reported before proceeding.

### Phase 1 — Static application shell

#### Task 1.1 — Create the shared stylesheet and page shells
**Files**
- `css/styles.css`
- `index.html`
- `movie.html`
- `series.html`
- `episode.html`
- `about.html`

**Scope**
- Create semantic, accessible page structure for all pages defined in the specification.
- Add shared navigation, page titles, main landmarks, and useful initial empty/loading content.
- Add minimal responsive layout, spacing, readable line lengths, system font usage, and `color-scheme: light dark`.
- Use native controls and elements; do not build custom replacements for browser UI.

**Acceptance criteria**
- Every page has a clear heading hierarchy, landmarks, and working navigation links.
- Pages remain understandable before JavaScript runs.
- Layout works at narrow and wide viewport widths.
- No frameworks, external UI libraries, or unnecessary assets are introduced.

### Phase 2 — Catalogue loading and validation

#### Task 2.1 — Define and add the initial catalogue
**Files**
- `data/subtitles.json`

**Scope**
- Add the versioned top-level catalogue structure from the specification.
- Initially use an empty `subtitles` array unless real, verified subtitle assets and records have been contributed.
- Set `schemaVersion` to `1` and use a valid `updatedAt` date.

**Acceptance criteria**
- The file is valid UTF-8 JSON.
- The top-level object contains `schemaVersion`, `updatedAt`, and `subtitles`.
- No placeholder or fabricated subtitle record is presented as real archive content.

#### Task 2.2 — Implement catalogue loading and record validation
**Files**
- `js/data.js`

**Scope**
- Fetch the catalogue using a project-relative URL.
- Check HTTP response status and JSON parsing errors.
- Validate the schema version, top-level shape, required record fields, supported formats, record types, and safe repository-relative paths.
- Enforce unique IDs and unique file paths.
- Exclude invalid records while allowing valid records to load; report useful diagnostics in the developer console.
- Expose a small reusable module API for pages and other modules.

**Acceptance criteria**
- Successful loading returns validated catalogue data.
- Network, HTTP, JSON, and unsupported-schema failures are distinguishable and actionable.
- Invalid records do not prevent valid records from being used.
- Paths containing traversal segments or unexpected external URLs are rejected.
- No persistent storage or external service is required.

### Phase 3 — Home page search and browse

#### Task 3.1 — Implement client-side search and filters
**Files**
- `js/search.js`
- `index.html` (only the required search-related markup and module hookup)

**Scope**
- Search the fields specified in `docs/SPEC.md`, including title, year, language, release, format, and episode information where present.
- Normalize search input and searchable values consistently.
- Add media type, language, and format filters using labelled native controls.
- Combine active filters with AND logic.
- Update the result list and result count without a page reload.
- Provide reset behavior, deterministic sorting, and a no-results state.
- Use safe DOM construction and text insertion.

**Acceptance criteria**
- Search and filters work together and can be reset.
- Empty search and unselected filters do not restrict results.
- Result counts match the displayed results.
- User-controlled and catalogue-provided text is never interpreted as HTML.
- The page reports catalogue loading failures instead of showing a misleading empty result state.

#### Task 3.2 — Connect home-page results to detail pages
**Files**
- `js/search.js`
- `index.html`

**Scope**
- Generate links to the correct movie or series detail page using stable slugs.
- Ensure URLs are encoded safely and remain valid under a GitHub Pages project path.

**Acceptance criteria**
- Movie results open `movie.html` with the expected identifier.
- Series/episode results open the relevant series context.
- Links do not assume the website is hosted at the domain root.

### Phase 4 — Film and television detail pages

#### Task 4.1 — Implement film detail and subtitle variants
**Files**
- `js/movie.js` (new module)
- `movie.html`

**Scope**
- Read and validate the movie slug from the query string.
- Select matching movie records and display title, year, and available subtitle variants.
- Provide preview and direct-download actions for each variant.
- Handle missing identifiers and unknown films.

**Acceptance criteria**
- Only records matching the requested movie slug are displayed.
- Each variant exposes its language, format, optional release label, preview action, and original-file download.
- Invalid or missing identifiers produce a clear not-found state and navigation back to the catalogue.

#### Task 4.2 — Implement series detail and season/episode navigation
**Files**
- `js/series.js` (new module)
- `series.html`

**Scope**
- Read and validate the series slug from the query string.
- Group episode records by season and episode.
- Display collapsible season groups with native `<details>` and `<summary>`.
- Link each episode to its episode detail page.

**Acceptance criteria**
- Episodes are grouped under the correct season, including season 00 specials.
- Episode ordering is deterministic and numeric.
- Each episode link contains the correct series, season, and episode identifiers.
- Missing or unknown series identifiers produce a clear not-found state.

#### Task 4.3 — Implement episode detail and subtitle variants
**Files**
- `js/episode.js` (new module)
- `episode.html`

**Scope**
- Read and validate series slug, season number, and episode number from the query string.
- Display episode context and only the matching subtitle variants.
- Provide links back to the series and home pages.

**Acceptance criteria**
- The selected episode is identified by the complete series/season/episode tuple.
- Subtitle variants for other episodes are not displayed.
- Invalid or missing parameters produce a useful not-found state.

### Phase 5 — Subtitle preview and download

#### Task 5.1 — Implement safe subtitle fetching and decoding
**Files**
- `js/preview.js`

**Scope**
- Fetch a selected subtitle as an `ArrayBuffer`.
- Detect UTF-8, UTF-16LE, and UTF-16BE byte-order marks.
- Apply a catalogue encoding hint when supplied and otherwise attempt strict UTF-8.
- Handle decoding errors without silently presenting corrupted text.
- Support a manual encoding override for likely legacy encodings when the browser supports the relevant `TextDecoder` label.
- Normalize line endings for preview display only and remove a leading decoded BOM where necessary.
- Keep original downloaded bytes untouched.

**Acceptance criteria**
- SRT, ASS/SSA, and WebVTT are displayed as plain text.
- Unsupported encodings and decoding failures are clearly reported.
- Preview content is never interpreted as HTML.
- No preview operation modifies or replaces the committed source file.

#### Task 5.2 — Add the native preview dialog and download interaction
**Files**
- `js/preview.js`
- Relevant detail page modules and HTML pages

**Scope**
- Use a native `<dialog>` for the optional modal preview.
- Provide a labelled close button and support native Escape behavior.
- Render subtitle text in `<pre>`.
- Keep a direct source-file link available as a fallback and download option.
- Optionally expose encoding and source path in a `<details>` section.

**Acceptance criteria**
- Preview can be opened and closed using keyboard-accessible native interactions.
- A failed preview does not remove the ability to download the original file.
- Download links target the validated local subtitle asset.
- Long subtitle lines and large previews remain usable without breaking the page layout.

### Phase 6 — Optional TMDB enrichment

#### Task 6.1 — Add the optional configuration template
**Files**
- `js/config.example.js`

**Scope**
- Document the client-side TMDB API v3 configuration shape.
- Explain that any key used in browser code is public and must not be treated as a server secret.
- Keep the real local `js/config.js` ignored by Git.

**Acceptance criteria**
- The example contains no real API key.
- The application can run when `js/config.js` is absent.
- No secret credential is committed.

#### Task 6.2 — Implement optional TMDB requests and attribution
**Files**
- `js/tmdb.js`
- Relevant detail page modules and HTML pages

**Scope**
- Request only the required movie or TV metadata for records with a valid `tmdbId` and configured key.
- Handle missing configuration, invalid keys, rate limits, missing metadata, and network failures.
- Display TMDB attribution wherever TMDB data or images are used.
- Preserve catalogue-based content as the fallback.

**Acceptance criteria**
- Browsing, previewing, and downloading work without TMDB configuration or connectivity.
- TMDB failures do not break page rendering.
- Requests use the correct movie or TV resource type.
- No server-side credential or persistent database is introduced.

### Phase 7 — About and contribution guidance

#### Task 7.1 — Complete the about page
**Files**
- `about.html`

**Scope**
- Explain supported formats, language metadata, file naming, provenance expectations, and the archive's static/read-only nature.
- Describe the pull-request contribution process.
- Link to the repository and relevant contribution guidance.

**Acceptance criteria**
- The page clearly states that the website does not upload files.
- Contributors are instructed to submit the subtitle asset and matching catalogue record together in one pull request.
- No token, account system, or runtime write API is requested.

### Phase 8 — Quality assurance and deployment

#### Task 8.1 — Perform functional and accessibility checks
**Files**
- Fix only files directly implicated by a verified issue; list every changed file in the task summary.

**Scope**
- Verify all page navigation and query-string handling.
- Verify catalogue loading, validation, search, filters, empty states, and error states.
- Verify preview decoding and original-file downloads for each supported format.
- Check keyboard operation, labels, semantic landmarks, focus visibility, and live status announcements.
- Check browser console errors and network requests.

**Acceptance criteria**
- All implemented user flows work with a valid catalogue and with an empty catalogue.
- Network and malformed-data failures are handled visibly.
- No unsafe HTML injection path is present.
- No unnecessary external runtime dependency is loaded.

#### Task 8.2 — Verify GitHub Pages compatibility
**Files**
- Fix only files directly implicated by a verified issue; list every changed file in the task summary.

**Scope**
- Test the site from a project-site base path rather than assuming root hosting.
- Verify all page links, module imports, catalogue fetches, and subtitle asset URLs.
- Confirm the repository's GitHub Pages source configuration with the project owner before changing deployment settings.

**Acceptance criteria**
- The site works when hosted as a GitHub Pages project site.
- All required assets resolve using correct relative paths.
- No build step or backend is required.
- Deployment settings are not changed without explicit approval.


### Phase 9 — Native-first search page refinement

This phase refines the existing home-page search experience using the organizational strengths observed in the AUR reference. The reference is used for information hierarchy and grouping only; its visual styling or implementation techniques must not override the native-first requirements in `docs/SPEC.md`.

#### Task 9.1 — Audit the current search page
**Files**
- Read-only inspection of `index.html`
- Read-only inspection of `css/styles.css`
- Read-only inspection of relevant search-page JavaScript modules

**Scope**
- Inspect the current search page structure, visual hierarchy, form behavior, results presentation, and responsive layout.
- Compare the implementation with the native UI principles in `docs/SPEC.md` and the search-page requirements in this task plan.
- Identify concrete issues and distinguish them from elements that already work well.
- Do not change application files during the audit.

**Acceptance criteria**
- Findings identify the relevant files and specific existing elements.
- Existing working behavior is recorded so it can be preserved.
- No application or documentation files other than an explicitly approved planning update are changed.

#### Task 9.2 — Review search-page semantics and heading hierarchy
**Files**
- `index.html`

**Scope**
- Review the page heading hierarchy and semantic landmarks.
- Ensure the search and filter controls are grouped and labelled with appropriate native HTML semantics.
- Use `fieldset` and `legend` where they provide a meaningful group label; do not add redundant headings or wrappers solely for appearance.
- Preserve the existing form submission and keyboard behavior.

**Acceptance criteria**
- The page has a clear and valid heading hierarchy.
- Search and filter controls have visible, programmatically associated labels.
- Semantic grouping reflects the actual relationship between controls.
- Native form behavior and keyboard operation remain intact.

#### Task 9.3 — Organize Search and Filters as one coherent form area
**Files**
- `index.html`
- `css/styles.css`

**Scope**
- Group the search field, search action, filters, and clear-filters action into one visually coherent search area.
- Keep Search and Filters as distinct logical groups within that area.
- Use minimal CSS for layout, spacing, and separation.
- Retain native `input`, `select`, and `button` rendering; do not create custom control appearances.
- Preserve the existing search and filter logic.

**Acceptance criteria**
- Search and filters read as one related interface area without losing their individual labels or grouping.
- The search action remains operable by pointer and keyboard, including the existing Enter-key behavior.
- All filters continue to work together using the established AND logic.
- Clear filters resets the relevant controls and results correctly.
- No custom-drawn form controls, `appearance: none`, UI framework, or decorative card system is introduced.

#### Task 9.4 — Refine the results heading and results presentation
**Files**
- `index.html`
- `css/styles.css`
- Relevant existing search-page JavaScript module, only if required

**Scope**
- Establish a clear visual relationship between the Results heading and the result count.
- Preserve the existing semantic results structure; retain a real HTML table where the current content is tabular.
- Improve readability with restrained spacing, borders, and optional subtle row differentiation.
- Allow long values to wrap where appropriate.
- Preserve the existing links and actions in each result.

**Acceptance criteria**
- The results heading and count are easy to scan and do not create redundant labels.
- Tabular data remains represented by semantic table markup rather than a collection of visually simulated rows or cards.
- Result content remains readable at narrow and wide viewport widths.
- Search results, links, and actions retain their existing behavior.
- Loading, error, empty, and no-results states remain distinguishable.

#### Task 9.5 — Refine responsive layout
**Files**
- `css/styles.css`
- `index.html`, only if a verified markup change is necessary

**Scope**
- Ensure the search form and filters reflow naturally at narrow viewport widths.
- Keep related controls together when space permits and allow sensible wrapping when it does not.
- Keep wide tabular results usable through a locally scrollable table container where needed.
- Avoid shrinking text or controls excessively to force content into the viewport.

**Acceptance criteria**
- Search, filters, and clear-filters remain usable on narrow screens.
- The page does not introduce unintended horizontal scrolling at the document level.
- Wide tables can be inspected without breaking the overall page layout.
- The layout remains usable at desktop widths.

#### Task 9.6 — Verify native-first behavior and search-page quality
**Files**
- Fix only files directly implicated by a verified issue; list every changed file in the task summary.

**Scope**
- Verify native rendering of search inputs, selects, and buttons.
- Verify visible focus indicators and keyboard navigation.
- Verify system light and dark color schemes.
- Re-test search submission, Enter-key behavior, all filters, clear-filters, result counts, and no-results behavior.
- Check responsive behavior and browser console errors.
- Confirm that no framework, custom form-control skin, or unnecessary dependency has been introduced.

**Acceptance criteria**
- Native browser and operating-system rendering is preserved for standard controls.
- No `appearance: none` or custom replacement controls are present.
- Keyboard operation and visible focus are preserved.
- Light and dark themes remain usable.
- All existing search and filtering behavior passes the checks above.
- Only verified issues within this task's scope are fixed.


## 3. Definition of done

A task is complete only when:
- Its stated scope has been implemented without silently expanding into later tasks.
- Its acceptance criteria have been checked.
- The changed files and relevant verification results are reported.
- No unrelated files or future-phase features have been added.
- The project owner has had an opportunity to review and approve the result before work proceeds.

The archive's first usable release is complete when all required phases have passed their acceptance criteria. TMDB enrichment remains optional and must not be a release blocker for core archive functionality.
