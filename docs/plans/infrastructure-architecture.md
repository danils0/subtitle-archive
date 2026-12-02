# Subtitle Archive — Infrastructure Architecture Proposal

**Status:** Proposed — for project-owner review  
**Date:** 2026-12-02  
**Repository baseline:** main at 844d544fba2b7db6fd0764f938351c6edf2f8be53a4bf54fff488dc3cd96aa59  
**Scope:** Architecture and migration proposal only. No application or production behaviour is changed by this document.

## 1. Executive decision

Evolve Subtitle Archive as **one curated data source, one static distribution surface, and independently maintained client integrations**. Keep those as architectural boundaries, not separate services.

The recommended near-term architecture is:

1. **Foundation — repository-backed canonical data.** Keep Git as the reviewable source of truth for metadata and original subtitle assets. Give media, subtitle resources, and byte-level assets distinct identities. Record provenance and an explicit distribution-rights decision separately.
2. **Distribution — generated, read-only static API.** Extend the existing validation-and-deployment pipeline to publish stable JSON documents and content-addressed original files under a versioned URL namespace. GitHub Pages remains the first host. It serves data; it does not calculate search results or accept writes.
3. **Ecosystem — independent adapters.** mpv, Kodi, Jellyfin, desktop tools, CLI applications, bots, and authorized third parties consume the same documented HTTP contract. They own their user interface, local-file access, settings, and platform-specific behaviour.

Do **not** add a backend, database, authentication layer, or object-storage provider now. The production catalogue is empty, the current static architecture is deliberately simple, and there is no evidence yet that its scale or workflows require a dynamic service.

The key architectural change is not “turn the website into a backend”. It is to make the data and its publication contract useful without the website.

### 1.1 Target in one diagram

~~~mermaid
flowchart TD
    C[Contributor] --> PR[GitHub pull request]
    PR --> REVIEW[Automated validation and human review]
    REVIEW -->|approved and merged| MAIN[Canonical data on main]
    REVIEW -->|rejected| CLOSED[Not published]
    MAIN --> BUILD[Build from the validated commit]
    BUILD --> SITE[Existing static website]
    BUILD --> API[Versioned static API documents]
    BUILD --> ASSETS[Content-addressed original assets]
    API --> MPV[mpv adapter]
    API --> KODI[Kodi add-on]
    API --> JELLY[Jellyfin plugin]
    API --> CLI[CLI and desktop tools]
    API --> BOT[Telegram bot]
    API --> PARTNER[Authorized external clients]
    ASSETS --> MPV
    ASSETS --> KODI
    ASSETS --> JELLY
    ASSETS --> CLI
    ASSETS --> BOT
    ASSETS --> PARTNER
~~~

The website and integrations consume the same published data, but neither is required to run the other. The website remains a useful first-party interface; integrations do not scrape its HTML or depend on its page modules.

## 2. Repository audit: verified current state

The repository is the source of truth for this audit. The current tree, code, documentation, and latest Actions runs were inspected on 2026-12-02.

| Area | Verified state | Architectural consequence |
|---|---|---|
| Hosting | GitHub Pages; a GitHub Actions workflow packages static files and deploys them | The current host can serve static API documents and assets, not execute request-time application logic |
| Website | Five HTML pages: home/search, movie, series, episode, and About | Keep this independent product and its existing information architecture |
| Runtime | Vanilla HTML, CSS, and JavaScript ES modules; native controls; no bundler or runtime framework | Reuse the current stack and avoid adding a framework merely for the API |
| Catalogue | data/subtitles.json, schema version 1, currently contains an empty subtitles array | There is no live production data migration to perform today |
| Production subtitle assets | No production subtitle files are currently tracked under subs/ | Do not imply that the public archive already contains a usable subtitle corpus |
| QA corpus | tests/fixtures/subtitles.json contains synthetic records and matching fixture assets for movie/episode, multi-season, specials, language, format, and edge-case coverage | Reuse fixtures for migration and contract tests, but never publish them as real records |
| Browser data layer | js/data.js loads the catalogue, validates its shape, rejects unsafe paths, tracks duplicate IDs/paths, and exposes a small module API | This is a useful site adapter, not yet a public API contract |
| Search | js/search.js scans and filters the loaded catalogue in the browser; it has no server-side search or pagination | Static API v1 must be explicit that clients download and search the catalogue locally |
| Metadata | Optional client-side TMDB enrichment; tmdbId is optional | TMDB is an external identifier/enrichment source, not a canonical identity or runtime dependency |
| Contribution | Pull requests add a subtitle file and its catalogue record together; the deployed site is read-only | Git review is the existing publication workflow; there is no submission service or moderation queue |
| Validation | Python standard-library validator and unit tests validate structure, types, IDs, paths, extensions, asset existence, fixture separation, and path/symlink containment | Extend this safeguard rather than replace it with a new validation stack |
| Deployment | Actions validates pull requests and pushes; packaging/deployment is gated on validation; tests/ is excluded from the Pages artifact | Reuse this pipeline as the static publisher |
| Documentation | AGENTS.md, README.md, docs/SPEC.md, and docs/TASKS.md describe the static constraints. docs/plans/ does not currently exist | This proposal belongs in a new plans directory and must not silently amend the existing specification or task plan |

The latest run associated with the audited main revision completed successfully. That confirms the workflow ran successfully for that revision; it does not establish that every browser, accessibility, encoding, or third-party integration scenario has been independently tested.

### 2.1 What is already strong and should be reused

- One JSON record per subtitle file and separate records for language/format/release variants.
- Stable movie and series slugs for website navigation.
- Repository-relative paths and GitHub Pages project-site compatibility.
- Original-file preservation; preview decoding is a browser-only presentation operation.
- Safe DOM construction and treating catalogue/subtitle content as untrusted text.
- A clean boundary between production catalogue/assets and synthetic QA fixtures.
- A Python validator and standard-library tests before publication.
- Pull-request review as the current controlled publication mechanism.
- An optional TMDB integration that does not block archive browsing.

These choices are compatible with an infrastructure platform. They do not need to be discarded to obtain one.

### 2.2 Gaps between the current implementation and the vision

The current schema and validator are a good website catalogue foundation, but they do not yet define infrastructure-grade resource contracts.

| Concern | Current implementation | Required evolution |
|---|---|---|
| Identity | Human-readable example IDs such as movie-arrival-2016-en-srt; uniqueness is checked | Opaque, immutable identifiers independent of title, language, release label, and storage path |
| Media relationships | Movie/episode fields are repeated on flat subtitle records; episodes refer to a series slug | Explicit media entities and relationships, including series → episode |
| Asset identity | A repository-relative file path | A SHA-256 digest and byte length for the exact original bytes; storage path remains an implementation detail |
| Deduplication | Duplicate paths are rejected; equal file contents are not explicitly indexed | Content-addressed asset identity so identical bytes can share one published object |
| Provenance | Optional free-form source string | Structured creator/contributor/source/origin information with a clear distinction between provenance and permission |
| Rights | No explicit legal-basis field or publication gate | A documented rights decision before any file enters public distribution |
| Revision history | Git history exists, but records have no explicit revision model | A stable subtitle identity with explicit revisions and immutable asset hashes |
| Language and track details | Language tag/name, format, optional encoding | Consistent BCP 47 tags and structured track attributes such as forced and SDH/CC where known |
| Matching | Search by title, year, language, release, format, and episode values | External identifiers, episode coordinates, release hints, and optional media fingerprints with explicit algorithms |
| API contract | data/subtitles.json is consumed by this website | A versioned, documented, client-independent API representation and machine-readable schemas |
| Distribution | Website links to repository-relative asset paths | Stable public asset URLs returned by API documents, without requiring clients to know repository layout |
| Moderation | PR review and CI; no pending state in a runtime service | Clear separation of candidate submissions, human approval, and published records |
| Operations | One static workflow | Deterministic publication from the exact validated revision; integrity and publication checks |

The existing source field must not be interpreted as legal clearance. Knowing where a file came from does not establish a right to redistribute it.

### 2.3 A concrete deployment invariant to fix

The current workflow has a correctness issue worth addressing before it becomes the publication foundation:

- The validation job checks out the revision associated with the triggering event.
- The packaging job then checks out the moving main branch rather than the exact revision that passed validation.
- For a manual dispatch from a non-main ref, validation can therefore run on that ref while packaging still deploys main.

A push arriving between validation and packaging can also make the deployed tree differ from the validated tree. The workflow currently succeeds on the latest audited run, but success does not remove this mismatch.

**Required invariant:** the artefact deployed must be built from the same immutable commit SHA that passed validation. Pass the event SHA through the workflow, build from that SHA, and either restrict manual deployment to main or deliberately validate and deploy the same selected ref. Record the source commit in the generated catalogue. Do not solve this by deploying unvalidated main.

## 3. Target architecture and boundaries

### 3.1 Foundation — Subtitle Archive Data

The Foundation owns canonical facts and original assets:

- Media identity and relationships.
- Subtitle identity, language, format, release association, and track attributes.
- Exact original bytes, byte length, checksum, and revision history.
- Provenance and public attribution.
- Rights decision and publication eligibility.
- Stable references to external media identifiers.
- A canonical schema and deterministic validation rules.

For the foreseeable future, the canonical source can remain version-controlled files in this repository. A database is not a prerequisite for a canonical data model.

### 3.2 Distribution — Subtitle Archive API

The Distribution layer turns approved canonical data into a stable public representation:

- A documented API version and machine-readable schema.
- A catalogue snapshot and, when useful, individual resource documents.
- Public download URLs for immutable assets.
- Consistent language, media, release, and rights metadata.
- Publication revision information and integrity values.

The first version is a **static read API over HTTPS**. A static API is still a useful API: it gives clients stable URLs, structured responses, schema guarantees, and direct asset retrieval. It is not a query-processing server.

### 3.3 Ecosystem — Subtitle Archive Integrations

Integrations are clients of the public contract, not modules inside the website:

- They call the API and fetch assets using documented URLs.
- They map platform-specific media metadata to the shared media model.
- They may compute local fingerprints when the user chooses to enable that feature.
- They own local caching, user preferences, language selection, and platform-specific subtitle installation.
- They do not write directly to canonical data or publish unreviewed content.

An integration should remain useful if the website is redesigned or the internal repository layout changes.

### 3.4 Component interaction

~~~mermaid
flowchart LR
    subgraph FOUNDATION["Foundation — source and rules"]
      META[Canonical metadata]
      FILES[Original subtitle files]
      RIGHTS[Provenance and rights review]
      META --- FILES
      RIGHTS --- META
    end
    subgraph PUBLISH["Publication pipeline"]
      VALIDATE[Schema and semantic validation]
      EXPORT[Static API and asset export]
      PAGES[GitHub Pages artifact]
    end
    subgraph DISTRIBUTION["Distribution — public HTTP"]
      CATALOG[Versioned catalogue]
      RESOURCE[Subtitle/media documents]
      BLOB[Immutable asset URLs]
    end
    subgraph CLIENTS["Independent integrations"]
      WEBSITE[Existing website]
      PLAYER[Media players]
      SERVER[Media servers]
      TOOLS[CLI / desktop / bot]
    end
    META --> VALIDATE
    FILES --> VALIDATE
    RIGHTS --> VALIDATE
    VALIDATE --> EXPORT --> PAGES
    PAGES --> CATALOG
    PAGES --> RESOURCE
    PAGES --> BLOB
    CATALOG --> WEBSITE
    RESOURCE --> WEBSITE
    BLOB --> WEBSITE
    CATALOG --> PLAYER
    RESOURCE --> SERVER
    BLOB --> SERVER
    CATALOG --> TOOLS
    RESOURCE --> TOOLS
    BLOB --> TOOLS
~~~

These are logical boundaries within one repository and one publication workflow. There is no reason to split them into separately deployed services at this stage.

## 4. Canonical data model

### 4.1 Separate media, subtitle resources, and assets

The current one-record-per-file approach is a good starting granularity. The next schema should distinguish three different things:

**Media** — what a subtitle is for.

- movie: a film.
- series: a television series or show.
- episode: one episode, with a parentId pointing to its series.
- A media entity has its own stable ID, title, optional year, optional episode coordinates, and zero or more namespaced external identifiers.
- A subtitle record references a movie or episode, not a free-form title string.

**Subtitle resource** — a contribution/variant associated with one media entity.

- One resource identifies one subtitle variant for one target media item.
- Language, format, track type, release metadata, provenance, rights decision, publication state, and revision belong here.
- Different languages, subtitle formats, forced tracks, SDH/CC variants, and release variants remain separate resources when they are meaningfully distinct.
- A resource ID remains stable when its display title or storage path changes.

**Asset** — the exact bytes delivered to the client.

- The asset is identified by its SHA-256 digest and byte length.
- Its bytes are immutable. A corrected file is a new asset revision, not an in-place mutation of the old bytes.
- Multiple records may refer to the same asset digest when they genuinely share identical bytes.
- The repository path is private to the storage/publication implementation; clients receive a public URL.

This separation avoids treating a filename as identity and avoids confusing a subtitle resource with the underlying media work or with a particular file revision.

### 4.2 Stable identifiers

Use opaque UUID identifiers for internal media and subtitle resources, generated once and never derived from mutable metadata.

Recommended representation:

- media_<uuid>
- sub_<uuid>

UUIDv4 is sufficient and can be generated with Python's standard library. UUIDv7 is also standardized in RFC 9562 if time ordering later proves useful, but a sortable identifier is not a current requirement. Do not use a title/language/format slug as a long-term public identity.

Keep separate identifiers for:

- The internal media entity.
- The internal subtitle resource.
- The asset bytes (sha256).
- External provider IDs such as TMDB, IMDb, or TVDB.

A TMDB ID is useful evidence for a media match, not a replacement for Subtitle Archive's own stable media ID. External IDs must be namespaced and typed because the same value may mean different entity types in different providers.

### 4.3 Proposed logical fields

The following is a target model, not an instruction to change the current schema in this task.

**Media entity**

| Field | Meaning |
|---|---|
| id | Stable internal media identifier |
| kind | movie, series, or episode |
| title | Primary display title |
| year | Optional original release/first-air year |
| parentId | Series ID for an episode; absent for movies and series |
| season, episode | Numeric coordinates for an episode; season 0 remains available for specials |
| episodeTitle | Optional episode display title |
| externalIds | List of {provider, entityType, value} entries |

**Subtitle resource**

| Field | Meaning |
|---|---|
| id | Stable internal subtitle identifier |
| mediaId | Movie or episode this subtitle belongs to |
| revision | Positive integer for the current resource revision |
| language | BCP 47 language tag, with optional display name |
| format | Initially srt, ass, or vtt, matching the current application |
| track | Optional structured type/flags: full, forced, SDH/CC, signs, etc. |
| release | Optional supplied release label and separately verified structured hints |
| encoding | Optional charset hint; absent means unknown, not automatically UTF-8 |
| asset | Digest, byte length, and generated public URL |
| provenance | Origin, creator/contributor attribution, source reference, and submitted date where known |
| rights | Reviewed distribution basis, licence/attribution where applicable, and review date |
| publishedAt | First publication time; publication state is derived from approved published data |

The schema should permit unknown optional fields for forward compatibility, but required identity, media references, language, asset integrity, and rights eligibility must be validated strictly.

### 4.4 Example API representation

~~~json
{
  "apiVersion": "v1",
  "sourceRevision": "844d544fba2b7db6fd0764f938351c6edf2f8be53a4bf54fff488dc3cd96aa59",
  "generatedAt": "2026-12-02T02:20:38Z",
  "media": [
    {
      "id": "media_550e8400-e29b-41d4-a716-446655440000",
      "kind": "movie",
      "title": "Arrival",
      "year": 2016,
      "externalIds": [
        {
          "provider": "tmdb",
          "entityType": "movie",
          "value": "329865"
        }
      ]
    }
  ],
  "subtitles": [
    {
      "id": "sub_550e8400-e29b-41d4-a716-446655440001",
      "revision": 1,
      "mediaId": "media_550e8400-e29b-41d4-a716-446655440000",
      "language": {
        "tag": "uk",
        "name": "Ukrainian"
      },
      "format": "srt",
      "track": {
        "kind": "full",
        "forced": false,
        "hearingImpaired": false
      },
      "release": {
        "label": "WEB-DL"
      },
      "asset": {
        "sha256": "<64 lowercase hexadecimal characters>",
        "sizeBytes": 12345,
        "fileName": "arrival-2016.uk.srt",
        "url": "https://danils0.github.io/subtitle-archive/assets/sha256/<prefix>/<digest>.srt"
      },
      "provenance": {
        "kind": "community",
        "creator": "Contributor display name",
        "sourceUrl": null,
        "submittedAt": "2026-12-01"
      },
      "rights": {
        "basis": "explicit-permission",
        "license": null,
        "attribution": null,
        "reviewedAt": "2026-12-02"
      },
      "publishedAt": "2026-12-02T02:20:38Z"
    }
  ]
}
~~~

Illustrative values only. This is not a real archive record and must not be copied into the production catalogue. The owner must approve the rights vocabulary before the example becomes a validation rule.

### 4.5 Language, release, and track semantics

- Use BCP 47 language tags rather than treating a two-letter code as universally sufficient. Examples include en, uk, and pt-BR. Keep display names optional so clients can localize language labels.
- Distinguish the language of the subtitle from a release/source label.
- Keep a human-provided release label when that is all that is known. Do not parse a filename and publish guessed codec, resolution, source, or release-group values as facts.
- Add standard track flags only when supported by contributor metadata or verified inspection. Forced, hearing-impaired/SDH, closed captions, signs-only, and full subtitles affect client selection.
- Keep the current SRT, ASS, and WebVTT support for the first iteration. Bitmap subtitle formats and paired assets require a separate explicit model; do not silently treat them as text files.
- Preserve the original file encoding and line endings. An encoding value is a hint, not a rewrite instruction and not proof of correct decoding.

### 4.6 Provenance is not permission

Record two independent concepts:

**Provenance** answers: who created or supplied this file, where did it come from, and what attribution should be shown?

**Rights** answers: what is the documented basis for making these exact subtitle bytes publicly downloadable?

A free-form source label, a public URL, a contributor statement, or the fact that a file is already online is not by itself proof of a right to redistribute it. A subtitle translation can also raise rights questions about the underlying work; do not assume that labelling something “fan-made” or attaching a licence to the text automatically resolves every issue.

Before public release, each resource needs a reviewed and recorded basis accepted by the project policy. Possible policy categories for the owner to approve include creator-owned material, explicit permission, public-domain material, or a suitable licence with required attribution. Unknown, disputed, or unreviewed material must not appear in the public catalogue or asset distribution. A maintainer's review date and a non-sensitive evidence reference can be recorded; private correspondence and personal data must not be copied into public metadata.

This document does not give a legal opinion or decide which classes of fan/community subtitles the project may distribute. That policy is an owner decision and a release gate.

### 4.7 Revisions and immutable bytes

- A subtitle resource ID identifies the continuing logical resource.
- A resource revision identifies a reviewed state of its metadata and asset association.
- Every asset revision gets a SHA-256 digest and byte length.
- A correction increments the resource revision and points to new immutable bytes. Never silently replace bytes at the same digest URL.
- Keep revision history in Git and, if useful for clients, expose the current revision plus a short history of prior published revision identifiers.
- Deduplication is by exact bytes, not by filename or title.
- A rights withdrawal must remove the resource from future catalogue output and stop serving its asset in future builds. Public Git history and copies already downloaded cannot be reliably recalled; avoid committing material before rights clearance.

## 5. Static API contract

### 5.1 Version 1 resources

Use a versioned path namespace under the existing GitHub Pages project base URL:

~~~text
https://danils0.github.io/subtitle-archive/api/v1/catalog.json
https://danils0.github.io/subtitle-archive/api/v1/schemas/catalog.schema.json
https://danils0.github.io/subtitle-archive/api/v1/schemas/media.schema.json
https://danils0.github.io/subtitle-archive/api/v1/schemas/subtitle.schema.json
https://danils0.github.io/subtitle-archive/assets/sha256/{prefix}/{digest}.{format}
~~~

V1 should start with a small contract:

| Resource | Method | Purpose |
|---|---|---|
| /api/v1/catalog.json | GET | Current published snapshot containing media entities and subtitle resources |
| /api/v1/schemas/*.schema.json | GET | JSON Schema documents describing the published envelope and resource types |
| /assets/sha256/{prefix}/{digest}.{format} | GET | Exact original subtitle bytes, addressed by SHA-256 |

A per-resource document such as /api/v1/subtitles/{id}.json can be generated when a client use case justifies it. It is not required for the first static release if the catalogue remains small.

The canonical domain is deliberately not fixed forever. Start with the existing Pages URL and use links returned in the API. A future custom domain can provide a cleaner long-term base without changing resource IDs or client logic.

### 5.2 What V1 does and does not promise

V1 promises:

- HTTPS GET access to a published catalogue snapshot, schemas, and original asset URLs.
- A documented versioned response shape.
- Stable resource IDs independent of repository file paths.
- Explicit media references, language tags, supported formats, asset digest, and byte length.
- Public rights/attribution metadata for approved resources.
- Deterministic ordering in the published snapshot.
- Additive optional fields within the v1 contract.

V1 does **not** promise:

- Query-string filtering, server-side full-text search, ranking, or pagination.
- An upload endpoint, contributor accounts, or a moderation API.
- Personal watch history, user profiles, or private libraries.
- An API key requirement for public read access.
- A guarantee that every title has subtitles or that one result is an exact release match.

A static host cannot process ?query=... and return filtered records. Clients must fetch the snapshot and apply local matching. Do not document a fake /search endpoint whose query parameters GitHub Pages ignores.

### 5.3 Catalogue response behaviour

The catalogue envelope should include:

- apiVersion.
- sourceRevision: the Git commit SHA from which this publication was built.
- generatedAt: the source commit timestamp or another reproducible build timestamp in UTC.
- media: media entity records.
- subtitles: published subtitle resource records only.

V1 is a complete snapshot, with no server pagination. Keep it simple while the corpus is small. If the snapshot becomes too large, first generate deterministic partitions or compact indexes (for example by media kind or stable ID prefix) and benchmark them. Add a dynamic search endpoint only when local filtering becomes measurably inadequate.

The sourceRevision must identify the exact validated source commit. It provides traceability from a client response back to the repository.

### 5.4 Asset URLs and caching

Publish assets at content-addressed URLs derived from their SHA-256 digest, for example:

~~~text
/assets/sha256/ab/abcdef...<full-digest>.srt
~~~

The full 64-character digest is part of the path; the short prefix is only a directory partition. The original extension is retained for client compatibility. The generator copies exact source bytes and verifies the output digest and size.

Benefits:

- A byte change creates a different URL.
- A corrected subtitle cannot accidentally overwrite a cached old file.
- Identical bytes can be published once even if multiple metadata records reference them.
- API clients do not need to know whether the source is stored in subs/, another Git path, or object storage later.

The catalogue is mutable; assets are immutable. Clients should cache assets aggressively and revalidate catalogue snapshots when their HTTP client/host supports it. Do not assume that GitHub Pages lets the project configure per-route Cache-Control headers or that it exposes identical caching behaviour forever. Verify actual headers and cross-origin browser access before promising cache or CORS guarantees.

The API's asset.url is authoritative. Clients must not reconstruct it from a media title, slug, or repository path. The fileName field is a suggested local filename; clients should not rely on a response header that the static host may not permit the project to customize.

### 5.5 HTTP and compatibility rules

- All public API documents and asset URLs use HTTPS.
- V1 is read-only and public; no token or user account is needed to retrieve public resources.
- Clients handle normal HTTP status codes, timeouts, offline states, and missing resources. They should retry transient network/5xx errors with bounded backoff and avoid hammering the host.
- A missing resource is an HTTP not-found result; clients must not interpret malformed JSON or a failed request as an empty successful catalogue.
- Do not depend on custom headers until verified against the real host.
- Unknown optional properties must be ignored by clients.
- Do not change the meaning or remove a required field in v1. A breaking data-contract change requires /api/v2/ while keeping v1 available for a documented transition.
- Do not use the website's DOM, CSS classes, query-string page routes, or internal JavaScript module exports as API contracts.
- JSON Schema Draft 2020-12 is a sensible published schema format. Keep semantic checks (cross-record references, asset hashes, legal publication gate) in the repository validator; JSON Schema alone cannot prove those properties.
- OpenAPI is unnecessary for the first read-only static catalogue. Add an OpenAPI document if/when a request-processing API with query parameters, pagination, or write operations is introduced.

### 5.6 Search and media matching contract

Search and matching should be separate concepts:

**Discovery** finds candidate media/subtitle resources using title, year, media kind, external IDs, language, episode coordinates, release label, and track flags.

**Matching** estimates whether a candidate subtitle belongs to the exact local media file/release.

The public model should make the following inputs representable, even if v1 clients initially use only a subset:

- Namespaced external media IDs: provider, entity type, and provider value.
- Movie title/year and series title/year.
- Series ID plus numeric season and episode.
- Subtitle language and optional preferred-language order.
- Format and track preferences.
- Release labels and only verified release metadata.
- Optional media fingerprints with an explicitly named algorithm and version.

Recommended matching precedence for future clients/services:

1. Exact namespaced external media ID plus correct entity type.
2. A verified media-file fingerprint using a named, versioned algorithm and required file-size inputs.
3. Exact series/season/episode coordinates or movie identity with year.
4. Normalized title/year matching.
5. Release-group and codec/resolution hints as ranking signals, not hard identity.

Do not store the user's local video path or upload video bytes. A fingerprint is computed locally and, only with the user's consent, the fingerprint and required size metadata are sent. A fingerprint of the video is distinct from the SHA-256 integrity hash of the subtitle asset. Never call them both simply “the hash”.

A future dynamic search response should expose a confidence/reason explanation rather than claim an exact match for a fuzzy title. Static v1 does not perform that ranking on the server.

## 6. Integration architecture

All clients should need the same small set of capabilities: read the catalogue, identify candidate media, filter subtitle variants by language/format/track, retrieve original bytes, verify integrity, and display attribution/rights metadata. The host application's user experience remains specific to that application.

| Consumer | Adapter responsibility | Shared infrastructure it needs | What stays client-specific |
|---|---|---|---|
| mpv | Lua user script that reads playback metadata, looks up candidates, downloads a chosen asset, and adds it to the active playback session | Catalogue, media identifiers, languages, track flags, asset URL, checksum | Key bindings, menu, local cache, language preferences, mpv track selection |
| Kodi | Subtitle service add-on that maps Kodi's movie/show/episode context to a search and returns downloadable results | Searchable media metadata, season/episode coordinates, language/format, download URL | Kodi add-on lifecycle, subtitle dialog integration, settings, download/install flow |
| Jellyfin | Server plugin/provider that searches for a library item and returns a subtitle candidate/download to Jellyfin | Media IDs, optional file fingerprint, language, format, track attributes, reliable asset delivery | Jellyfin plugin SDK/version compatibility, server library access, provider settings, subtitle installation |
| Desktop utility | Local library scanner that identifies media and finds missing subtitle languages | Same catalogue and matching metadata; optional fingerprint fields | Filesystem permissions, scanning, local naming, batch-download UX |
| CLI | Scriptable search, metadata display, download, and SHA-256 verification | Stable catalogue and asset contract | Exit codes, shell-friendly output, local cache, user configuration |
| Telegram bot | Bot service queries the public API and returns a result link or selected file | Same discovery and download contract | Telegram bot token, conversation state, commands, delivery limits, hosting |
| Authorized external platform | Partner consumes the documented HTTPS interface under an explicit agreement | Versioned schemas, stable IDs, attribution and rights data, operational/contact policy | Platform authentication, user experience, contractual limits and integration review |

### 6.1 mpv

mpv is a useful first player target because it supports user scripts and external subtitle addition. A small Lua adapter can observe playback state, resolve media metadata, request the static catalogue (or a future dynamic search endpoint), offer the user's preferred languages, download the selected file to a local cache, verify its digest, and add it as an external subtitle.

The adapter should use documented mpv scripting and input-command APIs; do not add mpv-specific fields to the canonical data model merely to satisfy a menu layout.

### 6.2 Kodi

Kodi has a subtitle-service/add-on model rather than a universal remote provider API. A Subtitle Archive add-on should translate Kodi's movie/show/episode context into the common media identifiers and coordinates, then map returned records into Kodi's own subtitle result/download flow. Add-on packaging and Kodi version compatibility belong to the adapter.

### 6.3 Jellyfin

Jellyfin integrations are server-side plugins/providers and therefore have a different lifecycle from mpv or Kodi add-ons. A plugin should translate the server's library item and available media metadata into the shared search inputs, retrieve an approved asset, and return it through Jellyfin's supported provider contract. Pin and test supported Jellyfin/plugin SDK versions; do not make a promise of compatibility with every server release.

### 6.4 CLI and desktop clients

These are the best early interoperability test clients because they exercise the API without requiring a media-player plugin SDK. A CLI can demonstrate that a client can list languages, search locally, download by returned URL, and verify the SHA-256 digest. A desktop utility can later add filesystem scanning and optional matching.

### 6.5 Telegram and third-party platforms

A Telegram bot is a client of the same public distribution contract, not a second subtitle database. It may send a download link or a file, but its token and runtime state belong to the bot deployment, never the static website or public catalogue.

An external streaming/media platform is in scope only when it is authorized to use the service and the content is legally distributable for that use. Do not build scrapers, bypass access controls, or assume a platform's API terms authorize rehosting its captions. Partner authentication, rate agreements, and attribution requirements are separate from the public read-only API.

## 7. Submissions, moderation, and public publication

### 7.1 Keep the existing PR workflow as the first moderation system

For a small independent project, the current workflow is proportionate:

1. A contributor proposes a media record, subtitle resource, and original asset together.
2. Automated validation checks schema, references, file safety, format, digest, size, and test fixtures.
3. A maintainer reviews metadata, provenance, attribution, and the project's distribution-rights criteria.
4. The maintainer merges only an approved contribution.
5. The main-branch publication pipeline generates public catalogue documents and assets.
6. Rejected or pending contributions never enter the generated public catalogue.

A pull request is the review object; the published catalogue is the public read model. Do not add a separate moderation database merely to mirror GitHub's review status.

### 7.2 Important public-repository limitation

The repository is public. Files committed to a contributor's public branch and included in a pull request may be publicly accessible before the pull request is merged and before the Pages deployment runs.

Therefore, the PR workflow is not a private quarantine. Do not ask contributors to upload potentially infringing, sensitive, or rights-uncertain subtitle files into a public PR while clearance is unresolved. Use a preliminary rights check and a private, owner-controlled contact path before a file is placed in the public repository. If the project later needs a true private submission queue, that is a separate capability requiring private/quarantine storage and authenticated moderator access.

Once bytes have entered public Git history, deleting the current path does not erase historical clones, forks, caches, or copies already downloaded. The project can remove future distribution and may need a coordinated history cleanup for exceptional cases, but it cannot promise universal recall.

### 7.3 Future submission service, only if justified

~~~mermaid
flowchart LR
    SUB[Submitter] --> INTAKE[Authenticated intake]
    INTAKE --> QUAR[Private quarantine storage]
    QUAR --> REVIEW[Human moderation and rights review]
    REVIEW -->|approved| PUBLISH[Curated publication pipeline]
    REVIEW -->|rejected| HOLD[Reject / delete under policy]
    PUBLISH --> PUBLIC[Public static API and assets]
~~~

Such a service would need upload limits, private object storage, malware/content validation appropriate to accepted formats, moderator authentication, audit events, retention/deletion rules, and protection against publishing before approval. It is **not** part of the near-term architecture. A direct upload to the public repository or a browser-held GitHub token is not an acceptable shortcut.

## 8. Hosting and technology choices

### 8.1 Recommended now: Git + deterministic static publication

| Layer | Recommendation | Why it fits this repository |
|---|---|---|
| Canonical metadata | UTF-8 JSON files in Git | Reviewable, portable, versioned, and already used by the site |
| Original assets | Preserve current repository-backed originals initially | No production corpus or scale evidence justifies migration |
| Validation | Extend the existing Python standard-library validator and tests | Existing conventions and safeguards are already in place |
| Public schemas | JSON Schema Draft 2020-12 documents | Machine-readable contract without a runtime framework |
| API publisher | Small deterministic Python build step | Reuses the existing CI environment; no browser/runtime dependency |
| Static hosting | Existing GitHub Pages deployment | No always-on process, server maintenance, or database bill |
| Website | Existing vanilla HTML/CSS/ES modules | Maintains the first-party site's independence and native-first design |
| Client integrations | Separate scripts/add-ons/plugins consuming HTTPS JSON | Platform-specific code does not leak into the canonical model |

The build step should produce a Pages artifact in the runner's temporary directory. Generated API documents and hash-addressed copies do not need to be committed as a second source of truth. The source catalogue and original source files remain reviewable in Git.

The generator should be deterministic for a given commit: stable ordering, stable serialization, source commit recorded in output, exact byte copies, and repeatable hash/size checks. It should not contact TMDB or another external metadata service during the publication build.

### 8.2 When object storage becomes justified

Git is excellent for a small curated corpus and poor as an unlimited binary-object store. Consider moving original assets out of the Git repository when one or more measurable problems appear:

- Cloning/fetching the repository becomes unnecessarily expensive because of subtitle history.
- Large asset changes dominate repository size or Pages build/artifact time.
- Asset retention, storage lifecycle, or delivery throughput needs exceed the practical Git/Pages workflow.
- Independent asset deletion/retention or a separate access policy becomes operationally necessary.

At that point, keep the metadata model and API links storage-neutral. Store objects under their SHA-256 identity in an S3-compatible object store and serve them through a public HTTPS domain/CDN. Keep the Git repository as the curated metadata source and publication record until there is a separate reason to move it.

Do not choose a vendor solely because it is fashionable. Compare current pricing, egress, storage limits, regional availability, CORS, cache controls, backup/export options, and operational burden when real usage data exists.

### 8.3 When a dynamic API and database become justified

A dynamic API is justified only when the project needs capabilities that static documents cannot reasonably provide, for example:

- Server-side full-text/fuzzy search, ranked matching, or paginated queries over a corpus too large for reasonable client-side scanning.
- On-demand matching by supported media fingerprints.
- A private submission queue and authenticated moderator workflow.
- Usage-sensitive rate limits, partner credentials, audit events, or operational controls that static hosting cannot implement.
- More complex writes and concurrent curation that no longer fit Git pull requests.

If those needs arise, prefer **one small modular application** with a relational database and object storage, not microservices. PostgreSQL is a sensible relational choice if transactional multi-user writes and queries are required; object storage remains separate from metadata. The service should expose the same public resource model and continue exporting a static catalogue for the website and cacheable public distribution where practical.

Do not select a database, backend language, hosting vendor, or authentication product now. Reassess them against actual read/write volume, operator capacity, cost, and data portability at the trigger point.

### 8.4 Caching, CORS, and availability

- Content-addressed assets give the project immutable URLs even if the underlying host's cache-header controls are limited.
- The catalogue is a changing snapshot. Include sourceRevision and timestamps, and verify the host's actual ETag/Last-Modified behaviour before documenting client cache guarantees.
- Cross-origin browser clients (browser extensions or web clients on other origins) need a real CORS test. Do not claim cross-origin support merely because command-line clients can fetch the JSON. If the current host's headers are insufficient, choose a static host/CDN that exposes the required headers before promising browser integration.
- Keep a simple uptime check and verify that the published catalogue references only assets that exist in the same deployed artefact.
- Do not add user tracking or collect local media paths. Any future aggregate analytics should be privacy-minimal and opt-in where appropriate.

## 9. Security, reliability, and integrity

The current security posture is a useful base, but infrastructure publication adds several checks.

**At ingestion and validation**

- Keep the current path normalization, allowed-directory, extension, duplicate-ID, duplicate-path, and symlink-containment checks.
- Validate internal ID uniqueness and all media/subtitle references.
- Compute SHA-256 and exact byte length from the original asset. Reject mismatches and never normalize or rewrite source bytes.
- Validate language tags and enumerated formats/track fields.
- Check filename and path safety; do not accept arbitrary external asset URLs in canonical source data.
- Enforce a documented maximum asset size and allowed formats before ingestion.
- Validate metadata structure and basic subtitle-file sanity without executing or rendering untrusted content.
- Keep synthetic fixtures out of public catalogue output and deployment.

**At publication**

- Publish only resources with an approved rights decision.
- Generate output only from the exact validated commit SHA.
- Ensure every public asset URL resolves and returns bytes whose digest matches the catalogue.
- Ensure no fixture paths, pending submissions, private evidence, API keys, or contributor personal data appear in the public artefact.
- Keep the existing optional TMDB client key out of Git; remember that any key shipped to browser code is public.

**At consumption**

- Treat all catalogue strings and subtitle contents as untrusted.
- Keep preview rendering as plain text in the website. Do not execute ASS script content or inject subtitle content into HTML.
- Clients verify the downloaded asset digest before accepting a file into a managed cache.
- Validate the scheme/host of returned download URLs where clients have a network security boundary; do not blindly follow arbitrary URLs from untrusted metadata.
- Apply bounded retries and timeouts. Avoid unbounded parallel asset downloads.

**At operations**

- Keep a recoverable Git mirror/backup of canonical metadata and assets.
- Rebuild the Pages artefact from a known commit rather than treating the deployed artefact as the source of truth.
- Record CI validation results and publication source revision.
- Document a contact/takedown path before the first real public subtitle contribution.

## 10. Evolution without breaking the existing website

### 10.1 Keep the website as a first-class client

Do not redesign the website to imitate API resources and do not replace the five current pages with a generic client interface.

The website keeps its existing roles:

- index.html remains catalogue search and browse.
- movie.html, series.html, and episode.html remain focused detail pages.
- about.html remains the project and contribution guide.
- js/data.js remains the website's adapter between published data and the page modules.
- js/preview.js remains responsible for browser preview and decoding behaviour.

The UI may map a normalized media/subtitle model into the same view model the pages currently consume. This is an internal compatibility adapter; external integrations use only /api/v1/.

### 10.2 Schema migration strategy

Do not silently reinterpret schema version 1.

1. Keep schema v1 readable while the API and target model are reviewed.
2. Define the next canonical schema explicitly, including media references, asset digests, provenance, and rights.
3. Use the existing synthetic fixtures to test conversion and validation. They are QA-only and must not become production records.
4. Because the production catalogue is empty, there is no live subtitle-record migration to preserve today. Still, keep an explicit migration function/test so the transition is reproducible if real records are added before the migration is approved.
5. Update the website data adapter and Python validator in one coordinated change, or generate a compatible website view from the canonical data. Do not leave the website reading a new schema it cannot validate.
6. Publish API v1 as a separately versioned representation. Its schema must not be coupled to the internal source filename or the website's in-memory view model.
7. For future breaking public changes, add /api/v2/ and document the support window for v1. Do not make a breaking change by editing v1 in place.

### 10.3 Keep the current constraints until separately approved

AGENTS.md and docs/SPEC.md currently prohibit a backend, database, upload service, framework, and package/runtime dependency. This architecture document is a proposal, not an amendment to those binding constraints.

Do not implement a backend or silently change the current project rules as part of this proposal. Once this architecture is reviewed and approved, make a separate, explicit update to docs/SPEC.md and the task plan describing which constraints remain and which narrowly change. The existing Phase 13 section in docs/TASKS.md is marked **Proposed — pending project-owner review**; this proposal does not replace or approve that phase.

## 11. Incremental implementation roadmap

The roadmap deliberately starts with a static publication slice and defers every runtime service.

### Milestone 0 — Close the publication correctness gap

**Priority:** P0, before publishing API output.

- Change the Actions workflow to build/deploy the same immutable commit SHA that passed validation.
- Make manual dispatch semantics explicit: either restrict publication to main or validate and deploy the selected ref consistently.
- Include the source commit SHA in deployment metadata.
- Verify that a pull request validates but never deploys.

**Acceptance criteria:** a run proves that the checked-out source SHA, validated SHA, generated catalogue sourceRevision, and deployed artefact all refer to the same commit.

### Milestone 1 — Freeze the public data and rights contract

**Priority:** P1, first infrastructure milestone.

- Agree the accepted public-distribution rights policy and attribution requirements.
- Define Media, Subtitle, and Asset schemas with stable UUID resource IDs, BCP 47 language tags, typed external IDs, revision rules, provenance, and rights fields.
- Publish JSON Schema documents and concise API/field documentation.
- Define the exact meaning of every public rights status; no unknown or pending status may be published.
- Define SHA-256 and byte-length integrity requirements.
- Keep the production catalogue empty until real content passes the new policy and validation.

**Acceptance criteria:** representative schema examples validate; cross-reference and semantic rules are documented; rights review is a publication gate; no real or synthetic fixture record is misrepresented as public content.

### Milestone 2 — Build the static publisher and API v1

**Priority:** P1.

- Add a small Python standard-library publication generator reusing the existing validator.
- Read canonical data and the original files from the same checked-out commit.
- Generate /api/v1/catalog.json and published JSON Schemas.
- Generate hash-addressed asset copies in the Pages artefact; verify copied bytes, digest, and size.
- Emit only approved published records. Exclude fixture and pending data by construction.
- Preserve the existing website files and project-relative paths in the same artefact.
- Add tests for deterministic output, deduplication, bad hashes, broken media references, rights-gate failures, missing assets, and fixture exclusion.

**Acceptance criteria:** identical source commit produces identical metadata output; every published URL resolves within the artefact; every delivered asset matches the source bytes and digest; the production catalogue can remain empty and the website remains usable.

### Milestone 3 — Website adapter and developer documentation

**Priority:** P1/P2.

- Update js/data.js to consume the approved canonical data or its generated website view.
- Preserve existing page-module responsibilities and visible behaviour.
- Add a concise API quick start with a curl example, schema links, language/format fields, integrity verification, cache guidance, and versioning policy.
- Test catalogue loading and error handling locally and on the deployed project-site base path.
- Test actual CORS behaviour from a different browser origin before listing browser-extension support.

**Acceptance criteria:** the five-page website still works with empty and fixture-driven catalogues; external clients can discover and verify a subtitle using only the API documentation, without parsing website HTML or source-tree paths.

### Milestone 4 — Prove interoperability with a small reference client

**Priority:** P2.

- Start with a CLI client or test harness that reads the catalogue, filters by title/media kind/language/format, downloads an asset, and verifies SHA-256.
- Then prototype an mpv Lua adapter for local playback metadata, language selection, local caching, and external subtitle loading.
- Document the client contract and keep the adapter separate from the website and canonical data.
- Use synthetic fixtures for automated integration tests; do not publish them.

**Acceptance criteria:** at least one independently runnable client uses only the documented API contract and handles offline, missing-resource, and digest-mismatch cases correctly.

### Milestone 5 — Add platform-specific integrations

**Priority:** P2/P3, after contract stability and a useful public corpus.

- Build a Kodi subtitle-service add-on against supported Kodi versions.
- Build a Jellyfin provider plugin against explicitly supported server/plugin SDK versions.
- Add a Telegram bot or desktop utility only when a clear user workflow justifies maintaining it.
- Publish compatibility notes, release artefacts, and a simple contribution guide for third-party adapters.

**Acceptance criteria:** each client has its own tests and release lifecycle; no integration writes directly to the public catalogue or creates a second source of truth.

### Milestone 6 — Reassess storage and dynamic capabilities

**Priority:** Conditional; no date commitment.

- Measure catalogue download size, client search latency, repository clone/build size, asset growth, and hosting reliability.
- Partition static indexes if that solves the actual catalogue-size problem.
- Move immutable assets to S3-compatible object storage only when Git/Pages asset handling creates a measured operational problem.
- Introduce one dynamic API application and a database only when server-side search, authenticated moderation, partner controls, or write concurrency are genuinely required.
- Continue publishing a static public snapshot where it benefits caching and client independence.

**Acceptance criteria:** any new service has an explicit problem statement, measurable reason, operating-cost estimate, backup/export plan, and a migration path that preserves resource IDs and API compatibility.

## 12. Decisions requiring project-owner input

The architecture can proceed with the recommendations above, but these policy/product questions should be settled before publishing real content or declaring the public contract final.

1. **Public distribution policy (blocking):** Which legal bases are acceptable for a subtitle to be publicly hosted and redistributed? Is explicit creator permission required for all community translations, or are there other reviewed categories the project is willing to accept? Define attribution and a takedown contact/process. Until this is decided, keep the production catalogue empty.
2. **Contributor identity and evidence (blocking for ingestion):** Should public attribution use real names, GitHub handles, chosen pseudonyms, or allow anonymous contributions? Which non-sensitive proof of permission can be published, and what evidence must remain private?
3. **Pre-submission workflow (blocking for rights-sensitive material):** Is a preliminary private clearance contact required before contributors add files to a public pull request? The recommendation is yes, because branches and pull-request assets in this public repository are not private quarantine.
4. **Canonical schema approval (blocking for implementation):** Approve the normalized Media/Subtitle/Asset model and opaque IDs, or choose a simpler flat representation knowingly. The recommendation is normalized entities with one subtitle resource per media/language/format/release variant.
5. **First integration priority:** Which first external client is most valuable after the CLI contract test: mpv, Kodi, or Jellyfin? The technical recommendation is CLI first, mpv second, then platform-specific server/player add-ons.
6. **Long-term public domain:** Is the existing GitHub Pages project URL acceptable as the initial API base, with a custom domain considered later? The recommendation is to start on Pages and keep returned URLs authoritative so a future domain change is manageable.

No owner input is needed to avoid adding a backend now, keep public reads unauthenticated, preserve the native-first website, or defer microservices and vendor selection.

## 13. Completion state and changed files

This proposal is ready for review. It does not implement a backend, API runtime, data migration, submission form, object storage, or client integration.

**Changed file in this task:**

- docs/plans/infrastructure-architecture.md — new architecture proposal.

No existing specification, approved plan, production catalogue, subtitle asset, website page, or workflow is changed by this architecture-only deliverable.

## References

The following primary documentation informed the integration and schema recommendations:

- [GitHub Pages overview](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) — static site hosting model.
- [GitHub Actions contexts](https://docs.github.com/en/actions/learn-github-actions/contexts) — event/ref/SHA information for tying publication to the validated source revision.
- [JSON Schema specification](https://json-schema.org/specification) — Draft 2020-12 machine-readable schemas.
- [RFC 9562: UUIDs](https://www.rfc-editor.org/rfc/rfc9562) — standard UUID formats, including v4 and v7.
- [RFC 5646 / BCP 47: Language Tags](https://www.rfc-editor.org/rfc/rfc5646) — language-tag structure and semantics.
- [mpv manual: Lua scripting](https://mpv.io/manual/stable/#lua-scripting) and [input commands](https://mpv.io/manual/stable/#input-commands) — user-script and external subtitle loading capabilities.
- [Kodi subtitle services](https://kodi.wiki/view/HOW-TO:Set_up_subtitle_services) and [Kodi Python Player API](https://xbmc.github.io/docs.kodi.tv/master/kodi-base/d9/da1/group__python___player.html) — platform-specific subtitle integration model.
- [Jellyfin plugin documentation](https://jellyfin.org/docs/general/server/plugins/) — separate server-side plugin lifecycle.
