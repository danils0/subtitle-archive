# Subtitle Archive

A 100% static subtitle archive for movies and television episodes, hosted on GitHub Pages.

## Project status

The five website pages and their client-side modules are implemented:

- `index.html` — catalogue search and filtering.
- `movie.html` — film details, subtitle variants, preview, and downloads.
- `series.html` — series details, seasons, episodes, and navigation.
- `episode.html` — episode details, subtitle variants, preview, and downloads.
- `about.html` — archive conventions and contribution instructions.

The site uses the browser's native HTML controls and dialogs, with minimal CSS. TMDB metadata is optional and is not required for archive browsing or downloads.

Repository-level catalogue and asset validation is provided by a Python standard-library validator and unit tests. GitHub Actions runs these checks before packaging and deployment. Browser behavior and accessibility still require manual verification; passing automated checks does not certify those areas.

The implementation plan and task history are maintained in [docs/TASKS.md](docs/TASKS.md). Product behavior, data rules, and technical constraints are described in [docs/SPEC.md](docs/SPEC.md).

## Architecture and repository layout

- Static hosting only — no backend server, database, authentication service, or runtime upload API.
- Vanilla HTML, CSS, and JavaScript ES modules — no bundler, package manager, npm runtime dependency, or external UI framework.
- Subtitle files are stored in `subs/` and indexed by `data/subtitles.json`.
- Visitors can search, filter, preview subtitle text, and download the original files.
- Optional TMDB API v3 metadata enrichment runs client-side through the configuration template in `js/config.example.js`.
- `tests/fixtures/` contains synthetic QA catalogues and subtitle assets. These are development-only and are excluded from the GitHub Pages artifact.

Main repository structure:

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

The optional local `js/config.js` file is gitignored and is not committed. It may be created from `js/config.example.js` when client-side TMDB enrichment is desired. Any key placed in browser-delivered code is visible to visitors; use only a key intended for client-side use.

## Local preview

No dependency installation or build step is required. With Python 3 installed, run a static HTTP server from the repository root:

```sh
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000). Use an HTTP server rather than opening module-based pages through a `file://` URL, which can prevent browser fetches from working.

## Validation and tests

The validator checks the production catalogue and the committed QA fixture catalogue, including their schema, record identifiers, paths, supported formats, and referenced subtitle assets. It does not modify catalogue data or subtitle files.

Run the repository checks from the repository root with Python 3.10 or later:

```sh
python3 tests/validate_catalogue.py
python3 -m unittest discover -s tests -p "test_*.py"
```

The same commands run in GitHub Actions. Pull requests targeting `main` run validation but do not deploy. A push to `main` can be packaged and deployed only after validation succeeds. The Pages artifact excludes `tests/`, so QA fixtures are not published.

### Using the QA fixtures locally

The synthetic catalogue is intentionally separate from production data. To exercise fixture-only page states:

1. Back up `data/subtitles.json` and the current contents of `subs/`.
2. Follow the copy instructions and expected fixture URLs in [tests/fixtures/README.md](tests/fixtures/README.md).
3. Run the site through the local HTTP server described above.
4. Restore the production catalogue and subtitle files after testing.

Do not commit the temporary fixture catalogue or assets into production paths, and never deploy the fixture catalogue. The validator checks that production records do not reuse fixture identifiers or asset paths.

## Contributions

Pull Requests are the primary contribution method. A contribution must include both the subtitle asset in the appropriate `subs/` directory and its matching record in `data/subtitles.json` in the same change.

The deployed static website is read-only. Contributors should follow the file naming, metadata, provenance, and validation requirements in [docs/SPEC.md](docs/SPEC.md). Run both validation commands before opening a pull request.
