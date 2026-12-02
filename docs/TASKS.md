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



### Phase 10 — Native-first movie detail page refinement

This phase refines `movie.html` using the information-organisation patterns identified in the supplied AUR package-details HTML: clear item identity, labelled metadata, distinct related-content groups, and actions associated with the relevant item. The reference is used for information architecture only. Do not copy AUR branding, styling, search utilities, package-specific metadata, dependency sections, or community comments. Preserve the native-first principles in `docs/SPEC.md` and the existing functionality of Subtitle Archive.

#### Task 10.1 — Group the film title and year as one identity area
**Files**
- `movie.html`
- `js/movie.js`
- `css/styles.css`, only if a verified layout adjustment is necessary

**Scope**
- Present the film title and release year together as the page's primary identity.
- Keep one page-level `<h1>` for the film title.
- Integrate the existing year metadata into the introductory film header area rather than presenting a separate section whose only content is the year.
- Retain semantic `<dl>` markup for labelled metadata; do not duplicate the year in multiple places.
- Handle a missing year without displaying misleading or empty metadata.
- Preserve the existing loading, not-found, and error states.

**Acceptance criteria**
- The film title is the page's single primary heading.
- The year is clearly associated with the title and appears no more than once.
- Missing year information is handled cleanly.
- Metadata remains semantic and is rendered safely using DOM APIs and `textContent`.
- The page remains understandable when TMDB is unavailable or unconfigured.

#### Task 10.2 — Make subtitle files the primary content before TMDB enrichment
**Files**
- `movie.html`

**Scope**
- Place the Subtitle files section before the optional TMDB information section in the document order.
- Keep TMDB information as a distinct supporting section.
- Preserve the existing section headings, element IDs, live status regions, and JavaScript hooks unless a specific conflict is verified.
- Do not remove TMDB functionality or make it a prerequisite for subtitle browsing.

**Acceptance criteria**
- Subtitle files appear before optional TMDB information in the document and reading order.
- The subtitle archive remains the main content of the movie page.
- Existing JavaScript selectors and TMDB attribution continue to work.
- No unrelated page sections or navigation are introduced.

#### Task 10.3 — Clarify and standardise subtitle actions
**Files**
- `js/movie.js`

**Scope**
- Present the actions for each subtitle variant in this order: Preview, Download, Open original file.
- Rename the current `Open source` action to `Open original file` so it clearly refers to the archived subtitle asset, not its provenance.
- Keep Preview as a native `<button type="button">`.
- Keep Download and Open original file as ordinary anchors.
- Preserve the current preview, download, and file-opening behaviour; do not redesign the controls or add icon dependencies.

**Acceptance criteria**
- Every subtitle variant exposes the same action labels and order.
- Preview remains keyboard-operable and opens the existing native dialog.
- Download continues to point to the original archive asset.
- Open original file continues to open the corresponding subtitle file.
- No custom control appearance, `appearance: none`, or JavaScript framework is introduced.

#### Task 10.4 — Evaluate the subtitle list against a semantic table
**Files**
- Read-only inspection of `movie.html`
- Read-only inspection of `js/movie.js`
- Read-only inspection of `css/styles.css`
- Read-only inspection of `data/subtitles.json` and the actual committed movie subtitle assets

**Scope**
- Evaluate whether the existing `<ul>` of subtitle variants remains the clearest presentation for the real catalogue.
- Consider whether visitors need to compare several variants by language, format, and release.
- Check whether optional or long values and the three actions can remain readable on narrow screens.
- Use only real catalogue records and committed assets as evidence; do not invent movie records or add placeholder variants to justify a table.
- Retain the list when there are few variants or when a table would add complexity without improving comparison.
- If a table appears beneficial, record the proposed structure and its responsive implications for separate approval before implementation.

**Acceptance criteria**
- The decision to retain a list or propose a table is supported by actual archive content and user comparison needs.
- No markup, CSS, JavaScript, or catalogue data is changed during this evaluation task.
- A table is not introduced solely to imitate AUR's package metadata table.
- Any proposed table uses a caption, `<thead>`, `<tbody>`, and properly scoped header cells.

#### Task 10.5 — Display meaningful subtitle provenance when justified by archive data
**Files**
- `js/movie.js`
- `movie.html` or `css/styles.css`, only if required by the approved presentation

**Scope**
- Review the existing optional `source` catalogue field and determine whether actual archive values provide useful attribution to visitors.
- If useful provenance values exist, display them alongside the relevant subtitle variant without confusing provenance with the file's release label.
- Omit absent, empty, synthetic QA, or otherwise non-informative values.
- Do not introduce a separate large section for provenance.
- Keep all catalogue-provided text rendered safely with `textContent`.

**Acceptance criteria**
- Provenance is displayed only when it provides meaningful information about the subtitle.
- Each value is associated with the correct subtitle variant.
- Missing or non-informative source values do not produce empty labels or placeholders.
- Existing language, format, release, preview, and download information remains clear.
- No catalogue schema change or fabricated attribution is introduced.

#### Task 10.6 — Verify the movie page refinement
**Files**
- Fix only files directly implicated by a verified issue; list every changed file in the task summary.

**Scope**
- Verify the film identity with and without a release year.
- Verify that subtitle files precede optional TMDB information.
- Verify all subtitle actions for each available variant.
- Verify the chosen list or table presentation at narrow and wide viewport widths.
- Verify optional or absent provenance values.
- Re-test loading, not-found, and catalogue-error states.
- Check heading order, semantic landmarks, keyboard navigation, visible focus, live status announcements, and native light/dark rendering.
- Confirm that no custom control skins, `appearance: none`, external fonts, icon libraries, frameworks, or unnecessary dependencies have been introduced.

**Acceptance criteria**
- The movie page remains usable with and without TMDB metadata.
- The title, year, subtitle variants, and supporting information have a clear reading order.
- All existing preview and file access behaviour works.
- No unintended document-level horizontal scrolling is introduced.
- Native browser rendering and keyboard accessibility are preserved.
- Only verified issues within this phase's scope are fixed.


### Phase 11 — Compact native subtitle preview dialog

This phase refines the existing native subtitle preview on `movie.html`. The objective is a lightweight reader in which subtitle text is the primary content and encoding recovery appears only when automatic decoding cannot produce text. Keep the implementation native-first and do not change unrelated pages, catalogue behavior, subtitle assets, or download behavior.

**Confirmed design direction**
- The normal dialog contains only a concise heading, subtitle language and format as secondary information, the subtitle text in a readable `<pre>`, and an explicit close button.
- Do not display the source file path, selected/assumed encoding, decoder source, or implementation status in the normal preview.
- Do not show the encoding selector during normal operation.
- Show a short, visitor-friendly explanation and an optional native encoding selector only when automatic text decoding fails.
- Manual encoding choices are temporary to the current preview. They never alter the source file or catalogue.
- A successful `TextDecoder` call is not proof that the chosen encoding is semantically correct. Do not describe an encoding as reliably detected; use the catalogue value as a hint and do not invent automatic legacy-encoding detection.
- Preserve the existing BOM support, supported format handling, safe plain-text rendering, native dialog behavior, and original download actions.

#### Task 11.1 — Align the preview specification with the approved compact design

**Files**
- `docs/SPEC.md`

**Scope**
- Update the shared preview description in section 4.6 to match this phase's design.
- Retain the native `<dialog>`, `<pre>`, keyboard dismissal, and non-modal original-file/download fallback requirements.
- Remove the suggestion to expose source path and encoding information through a `<details>` disclosure in the visitor-facing preview.
- Specify that language and format are secondary metadata, while the source path and decoder diagnostics remain internal.
- Clarify that the encoding selector is hidden unless automatic decoding fails.

**Acceptance criteria**
- Section 4.6 no longer conflicts with the approved preview design.
- The specification does not require the source path or encoding details to be displayed.
- The static architecture, native-first constraints, and original-file preservation requirements remain unchanged.
- No application code or subtitle asset is modified in this documentation task.

#### Task 11.2 — Refine automatic decoding and manual recovery behavior

**Files**
- `js/preview.js`

**Scope**
- Preserve fetching the original subtitle as an `ArrayBuffer` and preserve the existing UTF-8, UTF-16LE, and UTF-16BE BOM recognition.
- Make the automatic decoding sequence explicit and strict:
  1. When a recognized BOM is present, try its indicated Unicode encoding.
  2. Without a BOM, try a supplied catalogue encoding hint when present.
  3. If the hinted decoding fails, try strict UTF-8 as the fallback.
  4. Without a hint, try strict UTF-8 directly.
- Keep `fatal: true` so malformed byte sequences do not silently become replacement characters.
- Preserve the supported manual alternatives: Windows-1251, Windows-1252, Shift_JIS, EUC-KR, and GB18030. Expose only labels supported by the current browser.
- Ensure a manual override can be applied after an automatic decoding failure, including when automatic BOM/hint handling was attempted.
- Keep the fetched bytes available in memory for manual retries so changing the encoding does not require downloading the file again.
- Distinguish decoding failures from fetch, HTTP, invalid-path, unsupported-format, and other errors. Only a genuine text-decoding failure should enable encoding recovery.
- Do not add heuristic encoding detection or claim that a successful decode proves the text is correct.
- Continue normalizing line endings for preview display only; never rewrite or normalize the committed subtitle asset.

**Acceptance criteria**
- BOM handling remains supported and takes precedence during automatic decoding.
- A failing catalogue hint falls back to strict UTF-8 before manual recovery is offered.
- Invalid UTF-8 or other malformed sequences produce a recoverable decoding failure, not partially displayed text.
- Manual retries decode the original in-memory bytes using the selected supported encoding.
- Unsupported encodings and non-decoding failures are reported distinctly and do not incorrectly expose the encoding selector.
- Existing SRT, ASS/SSA, and WebVTT plain-text preview support remains intact.
- No source subtitle file or catalogue record is changed.

#### Task 11.3 — Simplify the native dialog markup and preview states

**Files**
- `movie.html`
- `js/preview.js`

**Scope**
- Replace the current technical status-heavy dialog structure with a compact header, separate secondary metadata element, subtitle text, conditional recovery area, and explicit close button.
- Keep the heading concise (for example, “Subtitle preview”) and show language plus format separately beneath it.
- Keep the encoding selector and its visible label hidden by default. Populate its options from the supported manual encoding list.
- Add a short error message and a clearly labelled retry action for the decoding-error state only.
- Remove the source-path `<details>` section and all visitor-facing source-path output.
- Remove successful-decoding messages and encoding/source diagnostics from the normal state.
- Render decoded subtitle content using `textContent` in a plain-text `<pre>`; do not interpret subtitle markup as HTML.
- Keep loading and network/HTTP errors distinguishable from decoding errors without offering irrelevant encoding controls for them.
- On successful manual retry, hide the recovery controls and error message and show the readable subtitle text.
- Preserve native `showModal()` / `close()`, Escape-to-close behavior, and focus restoration. Keep the existing movie-page preview action as the dialog opener unless a verified integration issue requires a narrowly scoped adjustment.

**Acceptance criteria**
- The normal dialog contains only the heading, language/format metadata, subtitle text, and close control.
- The source path and encoding implementation details are not displayed.
- The selector is absent from the normal state and appears only after automatic decoding fails.
- A failed decode never leaves partial or corrupted text visible.
- A successful retry returns the dialog to the normal reading state.
- Fetch or HTTP errors do not incorrectly present an encoding problem.
- The original-file and download actions outside the dialog continue to work.
- All untrusted subtitle content remains plain text.

#### Task 11.4 — Add compact responsive dialog styling

**Files**
- `css/styles.css`

**Scope**
- Add only the CSS needed for dialog dimensions, internal layout, spacing, typography, and responsive behavior.
- Use a restrained single-column layout with a reasonable maximum width (approximately 52rem) and a viewport-constrained maximum height.
- Keep the heading and close action visible while the subtitle content scrolls internally.
- Make the `<pre>` region the primary scrollable area; preserve line breaks while wrapping long lines on narrow viewports.
- Ensure the dialog fits short viewports and small screens without causing document-level horizontal scrolling.
- Let the existing native light/dark color scheme apply to the dialog and native controls.
- Preserve visible browser focus indicators and native button/select appearance.
- Do not add decorative panels, custom controls, external fonts, animation, or `appearance: none`.

**Acceptance criteria**
- The dialog remains readable and usable on desktop, tablet, and narrow mobile viewports.
- Long subtitle files can be scrolled without moving the heading and close action out of view.
- Long unbroken lines wrap instead of forcing horizontal scrolling across the page.
- Native controls remain native and usable in both light and dark color schemes.
- CSS remains limited to the preview dialog and does not unintentionally alter other pages or controls.

#### Task 11.5 — Verify preview decoding, accessibility, and responsive behavior

**Files**
- Read-only verification of `movie.html`, `js/preview.js`, and `css/styles.css`
- Fix only verified defects within this phase; report any additional file that becomes necessary before changing it.

**Scope**
- Test automatic decoding with UTF-8 (with and without BOM), UTF-16LE, UTF-16BE, a valid catalogue encoding hint, a failing hint with UTF-8 fallback, and malformed byte sequences.
- Test each supported manual alternative where the current browser provides its `TextDecoder` implementation.
- Verify that an automatic decoding failure exposes the recovery controls, while network, HTTP, invalid-path, and unsupported-format errors do not expose an encoding selector.
- Verify that manual retries use the original bytes and do not alter the downloaded source asset.
- Test short and long subtitle files, multiline cues, and unusually long lines.
- Test opening and closing with the visible button and Escape, keyboard tab order, visible focus, and focus restoration to the preview trigger.
- Check the dialog's accessible name, metadata reading order, and error announcement.
- Check light and dark color schemes, narrow and short viewports, and the absence of page-level horizontal overflow.
- Recheck browser console errors, project-relative asset paths, and the existing Download/Open original file actions.

**Acceptance criteria**
- All supported automatic and manual decoding paths behave as described.
- No malformed or failed automatic decode is silently presented as readable text.
- The normal state has no encoding selector, source path, or technical status message.
- The recovery state is understandable and keyboard-operable.
- Escape, explicit close, focus handling, and native control behavior work correctly.
- Original subtitle bytes and unrelated pages/functionality remain unchanged.
- The changed files and verification results are reported, then work stops for project-owner review before any further phase or follow-up change.

**Verification record — 2026-12-02**

Owner-run browser checks:
- PASS — Compact preview layout and responsive behavior on desktop, tablet, and mobile.
- PASS — Light and dark color schemes.
- PASS — Preview text, including the available sample's encoding/BOM presentation, displays without visible corruption.
- PASS — Explicit close, Escape, backdrop dismissal, keyboard navigation, and focus restoration.
- PASS — Download and Open original file actions.
- PASS — Offline/network failure is reported without exposing encoding recovery controls.
- PASS — The malformed UTF-8 fixture displays a decoding error and the manual encoding selector.
- PASS — Selecting Windows-1251 and retrying displays readable Ukrainian text; the error and recovery controls then disappear.

Repository and static checks:
- PASS — Fourteen structural checks of the preview implementation and markup.
- PASS — The temporary malformed UTF-8 fixture and its catalogue record were removed after the recovery test.
- PASS — The remaining catalogue parses as valid JSON and retains its two pre-existing QA records.
- PASS — GitHub confirms the temporary fixture path no longer exists.

Limitations:
- Browser checks above were performed by the project owner; they were not independently run by the assistant.
- The full encoding matrix (all BOM variants, all supported manual alternatives, and every error class) and assistive-technology announcement behavior were not individually confirmed in this browser session. Do not treat those untested cases as passed.


### Phase 12 — Native-first TV series detail page refinement

This phase refines `series.html` so the identity of a series is clear, archived episodes are the primary content, and optional TMDB information remains secondary. Preserve the existing static architecture, catalogue schema, episode navigation, native disclosure behavior, and visual principles in `docs/SPEC.md`. Do not change the movie page, episode page, production catalogue content, or production subtitle assets. The owner-approved QA fixture migration in Task 12.6 is the sole exception: move the existing synthetic QA records and subtitle assets out of public paths and maintain an isolated fixture set under `tests/fixtures/`.

**Confirmed design direction**
- Present the series title, available year, and archive-coverage summary together as one introductory identity area.
- Remove the separate `Series information` section because the year is the only catalogue metadata currently shown there.
- Put `Seasons and episodes` immediately after the identity area and before optional TMDB information.
- Retain native `<details>` / `<summary>` season groups and a semantic `<ul>` of episode links. Do not replace them with a custom accordion, a table, cards, or a season selector.
- Keep episode identifiers in the `S<NN>E<NN>` form, show an episode title when one is available, and show the number of subtitle variants as secondary text.
- Display Season 00 as `Specials`; retain its `S00E<NN>` episode identifiers.
- Open the only available season by default; when multiple seasons exist, leave them collapsed. Each season remains independently expandable.
- Keep TMDB optional and place it after the archive content. It must not be required for browsing episodes.
- Use only minimal, page-scoped CSS for grouping, spacing, and long-text wrapping.

#### Task 12.1 — Group series identity and establish the page content order

**Files**
- `series.html`
- `js/series.js`

**Scope**
- Add a semantic introductory `<header class="series-heading">` within `<main>`, containing the existing series `h1`, year metadata `dl`, and archive status paragraph.
- Move the existing `#series-title`, `#series-metadata`, and `#series-status` elements into that identity area while preserving their IDs and JavaScript hooks.
- Remove the separate `Series information` section and its heading.
- Keep one page-level `h1`. Retain the existing live status semantics and loading, not-found, and catalogue-error behavior.
- Render the year only when the selected series has a valid year. Do not display a placeholder such as `Not available` when the year is absent.
- Place the `Seasons and episodes` section immediately after the identity area.
- Move the existing optional `#tmdb-section` after the seasons section. Preserve its IDs, attribution, and hidden initial state.
- Keep the existing site header, navigation, page description, and module loading unchanged.

**Acceptance criteria**
- The series title, optional year, and status summary form one introductory identity area.
- The page has exactly one `h1` and no redundant `Series information` heading.
- A missing year produces no empty label, placeholder, or duplicate metadata.
- The reading and document order is identity, seasons and episodes, then optional TMDB information.
- Existing element IDs used by `js/series.js` remain valid.
- Loading, not-found, and catalogue-error states continue to be announced and displayed correctly.
- No other page or shared navigation is changed.

#### Task 12.2 — Clarify archive coverage and standardise season and episode labels

**Files**
- `js/series.js`

**Scope**
- Change the successful page summary so it explicitly describes archived coverage, for example `12 episodes with subtitles in the archive.`
- Count unique season/episode pairs for the total episode count. Do not count subtitle files as separate episodes.
- Do not repeat the number of seasons in the introductory summary; season groups already communicate their own contents.
- Keep each season summary's episode count based on unique episode numbers within that season, not the number of subtitle records.
- Display numbered season headings without zero-padding (for example, `Season 1`, not `Season 01`). Continue displaying season 0 as `Specials`.
- Retain zero-padded episode identifiers such as `S01E01`; do not change URL parameters or catalogue numbering.
- For each episode, use the first non-empty `episodeTitle` among its subtitle records. Treat whitespace-only values as absent and fall back to the episode identifier when no title exists.
- Keep the episode link as the primary content of its list item and show the subtitle-variant count as adjacent secondary text.
- Preserve the existing pluralisation behavior for singular and plural episode and variant counts.

**Acceptance criteria**
- The introductory summary clearly refers to episodes represented in the archive, not the complete broadcast run of the series.
- Total episode counts are based on unique season/episode pairs.
- Season counts are based on unique episodes in each season.
- Subtitle variants do not inflate episode or season episode counts.
- Numbered season labels use ordinary numbers; Season 00 is labelled `Specials`.
- Episode identifiers remain zero-padded and links retain the correct series, season, and episode query parameters.
- An episode title is shown when any variant provides a non-empty title; otherwise only its identifier is shown.
- Each episode's displayed variant count matches the number of subtitle records grouped for that episode.
- Numeric sorting and safe DOM construction using `textContent` remain intact.

#### Task 12.3 — Set sensible default disclosure states for seasons

**Files**
- `js/series.js`

**Scope**
- When exactly one season group is rendered, set its native `<details>` element to open by default so its episodes are immediately visible.
- When more than one season is available, leave all season groups closed initially to keep the page compact.
- Do not use the `name` attribute to make the groups mutually exclusive. Visitors must be able to open multiple seasons at once.
- Do not add custom click handlers, ARIA roles, keyboard handlers, or JavaScript accordion behavior to native disclosure elements.
- Preserve independent native open/close interaction after initial rendering.

**Acceptance criteria**
- A series with one season shows that season's episode list immediately.
- A series with multiple seasons initially shows the season summaries without expanding their episode lists.
- Visitors can open multiple seasons and close them independently.
- Native `<details>` / `<summary>` keyboard operation, focus indication, and disclosure semantics are preserved.
- The behavior also applies correctly when the only available season is Season 00.

#### Task 12.4 — Keep optional TMDB information secondary and visitor-friendly

**Files**
- `js/series.js`

**Scope**
- Preserve the optional TMDB integration and ensure it runs independently of season and episode rendering.
- Keep the TMDB section hidden when there is no valid TMDB identifier, no local configuration, or no useful metadata to display.
- When a configured TMDB request fails, use a short visitor-friendly status message that says the additional information is unavailable and that archive content remains accessible. Do not expose configuration paths, API-key troubleshooting, HTTP status details, or raw exception messages in the page.
- Keep useful TMDB metadata and poster output in the existing section after the archive content.
- Preserve the existing TMDB attribution whenever TMDB data or imagery is displayed.
- Keep safe text insertion and lazy poster loading. Do not add new metadata fields, change the catalogue schema, or make a TMDB request a prerequisite for rendering the page.

**Acceptance criteria**
- Series identity and episode navigation work without TMDB configuration, a TMDB identifier, network access, or a successful TMDB response.
- No empty TMDB section is shown when the integration is unconfigured or there is no useful metadata.
- A TMDB request failure does not hide, clear, delay, or reorder the season and episode content.
- Visitor-facing failure text is concise and non-technical.
- TMDB attribution remains present whenever TMDB content or images are shown.
- No API key, configuration path, or raw error details are exposed in visitor-facing content.

#### Task 12.5 — Add minimal responsive styling for the series identity and season groups

**Files**
- `css/styles.css`

**Scope**
- Add page-scoped rules for `.series-heading` to group its title, metadata, and status with restrained spacing.
- Reset only the necessary margins on the identity area's children; do not create a bordered panel, card, background, or decorative container.
- Arrange the year metadata naturally beside or beneath the title as space allows, using ordinary document flow or a small flex/grid layout.
- Add a modest vertical gap between adjacent season `details` elements.
- Allow long series titles and episode names to wrap naturally. Apply `overflow-wrap: anywhere` only where needed to prevent unusually long unbroken text from overflowing.
- Keep the existing main content width, system font stack, native control rendering, and light/dark color scheme.
- Do not restyle the native `summary` marker or introduce breakpoint-specific layouts unless a verified viewport issue requires one.

**Acceptance criteria**
- The title, year, and archive summary read as one compact introductory group.
- Season groups are visually distinguishable through spacing alone.
- Long titles and episode names do not cause document-level horizontal overflow at narrow widths.
- Desktop and mobile layouts remain in normal document flow without a forced multi-column episode layout.
- No global styling regression is introduced on the movie, episode, search, or about pages.
- No custom control appearance, `appearance: none`, shadows, decorative cards, animations, external fonts, or icon dependencies are added.

#### Task 12.6 — Verify series page content, responsive behavior, and accessibility

**Files**
- Read-only verification of `series.html`
- Read-only verification of `js/series.js`
- Read-only verification of `css/styles.css`
- `js/data.js` only for the episode-title validation behavior required by the whitespace-only fixture
- `data/subtitles.json` and the two existing synthetic QA subtitle assets for migration out of production paths
- `tests/fixtures/**` for the isolated fixture catalogue, subtitle assets, and usage instructions
- Fix only verified defects directly within this phase; report any additional required file before changing it.

**Scope**
- Keep synthetic QA data committed only under `tests/fixtures/`; move the existing synthetic QA movie and series records/assets out of `data/subtitles.json` and `subs/`.
- Keep `data/subtitles.json` free of synthetic QA entries so fixtures cannot appear as public archive content.
- Use the committed fixture catalogue and matching subtitle assets for states not represented by production data, including multiple seasons, multiple variants, specials, missing and whitespace-only episode titles, and missing year metadata.
- Document how to activate and restore the fixtures locally. Never deploy the fixture catalogue or assets.
- Verify a series with one season, multiple seasons, and a specials-only season.
- Verify multiple subtitle variants for one episode, missing and whitespace-only episode titles, and a missing series year.
- Verify that episode counts are based on unique season/episode pairs and variant counts match their records.
- Verify season and episode numeric ordering, labels, and generated `episode.html` query parameters.
- Verify the default disclosure state for one season versus multiple seasons, including independent opening of multiple groups.
- Verify TMDB behavior with no identifier/configuration, useful metadata, no useful metadata, and request failure.
- Re-test loading, not-found, and catalogue-error states.
- Check keyboard navigation, native disclosure operation, visible focus, heading hierarchy, landmarks, and live status announcements.
- Check viewport widths of approximately 320–375 px, 768 px, 1024 px, and desktop; include long titles and long unbroken strings.
- Check native light and dark color schemes, browser console errors, project-relative paths, and unintended document-level horizontal overflow.
- Confirm that no frameworks, custom controls, external fonts, icon libraries, or runtime dependencies have been introduced.

**Acceptance criteria**
- All available production and fixture-driven cases behave as specified; fixture data and assets remain isolated under `tests/fixtures/` and are not exposed through the public catalogue.
- Episode links and counts remain correct for every tested case.
- The one-season and multiple-season disclosure defaults work as documented.
- TMDB remains optional and does not interfere with archive content.
- The page is readable at narrow and wide viewport widths without unintended horizontal overflow.
- Heading hierarchy, keyboard interaction, focus visibility, native disclosure semantics, and live status behavior are preserved.
- Light/dark rendering remains usable and native-first constraints are met.
- Only verified defects within Phase 12 are fixed, and the changed files plus verification results are reported.
- Work stops for project-owner review before any later phase or unrelated change is started.



### Phase 13 — Cross-page reliability and repository integrity

**Status:** Proposed — pending project-owner review  
**Objective:** Resolve the confirmed cross-page reliability defects, introduce repository-level validation before deployment, and align the documentation with the implemented project. Keep the existing 100% static, vanilla HTML/CSS/JavaScript architecture. This phase does not introduce new product features or redesign existing pages.

**Guiding constraints**
- Preserve the catalogue schema, existing page responsibilities, and the native-first design principles in `docs/SPEC.md`.
- Keep production catalogue records in `data/subtitles.json` and production subtitle assets under `subs/`.
- Keep synthetic QA catalogues and assets under `tests/fixtures/`; never expose them through the production catalogue or deployment.
- Keep original subtitle files byte-for-byte unchanged.
- Use Python's standard library for development-time validation only. Python must not become a website runtime dependency.
- Do not add a framework, bundler, package manager, npm dependency, backend, database, upload service, or browser automation framework in this phase.
- Do not add real subtitle records or assets as part of this phase. Keep the production catalogue empty until real content is deliberately curated.
- Do not silently expand a task's allowed file list. Stop and report any newly discovered issue requiring out-of-scope changes.

#### Task 13.1 — Restore episode preview controller compatibility

**Priority:** Critical

**Files**
- `episode.html`

**Problem**
The episode page initializes the shared preview controller, but its dialog markup is older than the controller's current required structure. The controller expects metadata, status, recovery, encoding, retry, and preview-text elements. Missing elements can cause initialization to fail before episode content is rendered.

**Scope**
- Update the episode dialog markup to provide the element IDs and structure expected by the existing shared controller.
- Match the compact preview and recovery interaction already used by the other detail pages.
- Keep the encoding selector inside the recovery flow rather than permanently displaying it.
- Remove unnecessary source-path disclosure from the visitor-facing preview.
- Preserve the native `<dialog>` behavior and existing download/open-original actions.
- Do not redesign or rewrite `js/preview.js`.

**Acceptance criteria**
- The episode page initializes without a preview-controller exception.
- The episode catalogue and episode details render normally.
- The preview opens and closes correctly through its visible controls and Escape.
- Normal preview, decoding-error, and manual encoding-recovery states work.
- The original subtitle file download/open behavior is unchanged.
- Movie and series preview behavior remains unchanged.
- The dialog remains semantically structured and keyboard-operable.

**Stop condition:** If the shared controller itself appears to contain a defect, stop and report the evidence before changing `js/preview.js` or any additional file.

#### Task 13.2 — Standardize visitor-facing TMDB failure handling

**Priority:** Medium

**Files**
- `js/movie.js`
- `js/episode.js`

**Scope**
- Apply the visitor-friendly failure behavior already established on the series page.
- State briefly that optional additional information is unavailable while archive content remains accessible.
- Do not expose raw exception messages, local configuration paths, API-key troubleshooting instructions, HTTP status diagnostics, or low-level network errors.
- Preserve the existing request flow, metadata fields, poster behavior, lazy loading, attribution, and independent rendering of archive content.
- Do not modify `js/tmdb.js` or change the catalogue schema.

**Acceptance criteria**
- Unconfigured TMDB, invalid credentials, network failure, and missing metadata do not prevent movie or episode archive content from rendering.
- Failure messages are short, consistent, and understandable to visitors.
- No raw error or configuration details appear in visitor-facing content.
- Successful metadata and poster output continue to work.
- TMDB attribution remains present wherever TMDB data or imagery is displayed.

#### Task 13.3 — Add automated catalogue and subtitle-asset integrity validation

**Priority:** High

**Files**
- `tests/validate_catalogue.py` (new)
- `tests/test_validate_catalogue.py` (new)
- `.github/workflows/jekyll-gh-pages.yml`

**Scope**
Create a development-time validator using only the Python standard library. It must validate the production catalogue and the committed QA fixture catalogues without modifying any catalogue or subtitle file.

The validator must check, as applicable to each catalogue:
- The JSON file parses and has the expected top-level structure and supported schema version.
- Required fields and value types match the existing project specification and browser-side validation contract.
- Record IDs and repository-relative subtitle paths are unique where uniqueness is required.
- Subtitle formats and file extensions are supported and consistent.
- Production subtitle paths resolve to existing files under `subs/`.
- Fixture subtitle paths resolve to existing files under `tests/fixtures/`.
- Paths are relative, remain within their permitted root after resolution, and cannot escape through parent-directory traversal.
- Production catalogue records do not reference fixture data or fixture assets.
- Existing documented movie and episode directory/filename conventions are checked without inventing stricter catalogue rules.
- Validation errors identify the affected catalogue/record/path and explain what failed.

Add standard-library unit tests covering valid input and representative invalid cases, including malformed JSON, missing or incorrectly typed fields, duplicate identifiers or paths, unsupported extensions, missing assets, path traversal, and production/fixture path separation. Tests must use temporary test data and must not rewrite production files.

**GitHub Actions scope**
- Run validation for pull requests targeting `main`, pushes to `main`, and manual workflow dispatch.
- Make the packaging/deployment job depend on successful validation.
- Ensure pull-request runs validate but never publish or deploy the site.
- Preserve the existing exclusion of `tests/fixtures/` from the published Pages artifact.
- Keep deployment credentials and existing Pages configuration unchanged.
- Do not alter repository branch-protection or ruleset settings automatically. After the workflow is in place, the project owner may mark the validation check as required in GitHub branch protection.

**Acceptance criteria**
- The validator succeeds on the current production catalogue and all committed fixture catalogues.
- Each unit test passes and exercises the intended validation condition.
- Deliberately invalid temporary catalogues/assets produce a non-zero validation result and actionable diagnostics.
- The validator never mutates production catalogue data, fixture data, or subtitle assets.
- A pull request targeting `main` runs validation and does not deploy.
- A push to `main` deploys only after validation succeeds.
- No fixture catalogue or fixture asset is included in the deployed artifact.
- No Python code or dependency is required by visitors' browsers.

#### Task 13.4 — Align project documentation with the implemented repository

**Files**
- `README.md`
- `docs/SPEC.md`

**Scope**
- Remove stale wording that describes the implemented static pages or architecture as future work.
- Update the README's project status, repository structure, and local preview/validation instructions to match the actual repository.
- Update the SPEC status and distinguish implemented architecture from behavior that still requires verification.
- Document the repository-level validation process and the CI/deployment safeguard.
- Describe the fixture directory and make clear that its contents are development-only and excluded from deployment.
- Retain the current product goals, non-goals, catalogue schema, static architecture, and confirmed design decisions.
- Avoid rewriting either document from scratch or documenting unimplemented functionality as complete.

**Acceptance criteria**
- README instructions work with the current repository layout and available tooling.
- SPEC accurately describes the implemented pages, modules, catalogue, fixtures, and deployment workflow.
- Implemented behavior, automated validation, and owner-performed browser verification are clearly distinguished.
- No stale statement contradicts the current implementation.
- No new feature or architectural commitment is introduced through documentation.

#### Task 13.5 — Perform cross-page regression verification

**Files**
- Read-only review of all five HTML pages, JavaScript modules, shared CSS, catalogue, fixtures, and GitHub Actions workflow.
- Fixes are limited to verified defects within Tasks 13.1–13.3 and their approved file lists.

**Scope**

Verify the following existing behavior without redesigning it:

| Area | Verification |
|---|---|
| Home/search | Catalogue loading, search, filters, sorting, empty results, and error states |
| Movie page | Identity, subtitle variants, preview, original-file actions, and optional TMDB |
| Series page | Identity, seasons, specials, episode counts, variant counts, ordering, and navigation |
| Episode page | Initialization, episode metadata, variants, preview, original-file actions, and navigation |
| Shared preview | Normal decoding, supported BOM handling, manual recovery, error states, close/Escape, and focus behavior |
| About/contribution | Contribution instructions and links remain correct |
| Shared layout | Project-relative asset paths, responsive behavior, light/dark color schemes, and no unintended horizontal overflow |
| CI/deployment | Validation runs on pull requests; deployment is gated; fixtures remain excluded |

Check representative viewport widths of approximately 320–375 px, 768 px, 1024 px, and desktop. Review heading hierarchy, landmarks, keyboard navigation, visible focus, native dialog/disclosure semantics, and live status announcements. Check the browser console and all relevant project-relative paths.

The full encoding matrix and assistive-technology announcement behavior must be recorded as verified only when actually tested. Automated structural checks do not substitute for browser or screen-reader verification.

**Acceptance criteria**
- All five pages load and their primary flows work with the production catalogue.
- Fixture-driven cases work and remain isolated from production content.
- No regression is found in search, navigation, preview, downloads, responsive layout, or optional TMDB behavior.
- No unintended console errors, missing project assets, or document-level horizontal overflow remain in the tested scenarios.
- Automated test results and owner-run browser checks are reported separately.
- Any behavior not tested is explicitly recorded as unverified, not passed.
- Work stops for project-owner review after this task. No subsequent phase or unrelated cleanup begins automatically.

**Phase 13 definition of done**
- Tasks 13.1–13.5 meet their acceptance criteria.
- The list of changed files and relevant test/verification results is reported.
- Production subtitle assets and catalogue contents remain untouched unless a separate, explicitly approved content task requires otherwise.
- Fixture assets remain excluded from the public site.
- The project owner reviews and approves the completed phase before further work begins.


## 3. Definition of done

A task is complete only when:
- Its stated scope has been implemented without silently expanding into later tasks.
- Its acceptance criteria have been checked.
- The changed files and relevant verification results are reported.
- No unrelated files or future-phase features have been added.
- The project owner has had an opportunity to review and approve the result before work proceeds.

The archive's first usable release is complete when all required phases have passed their acceptance criteria. TMDB enrichment remains optional and must not be a release blocker for core archive functionality.
