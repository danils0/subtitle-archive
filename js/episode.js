import { loadCatalogue } from "./data.js";
import { createPreviewController } from "./preview.js";
import { loadTmdbDetails } from "./tmdb.js";

const titleElement = document.querySelector("#episode-title");
const statusElement = document.querySelector("#episode-status");
const metadataElement = document.querySelector("#episode-metadata");
const tmdbSection = document.querySelector("#tmdb-section");
const tmdbStatus = document.querySelector("#tmdb-status");
const tmdbMetadata = document.querySelector("#tmdb-metadata");
const subtitlesElement = document.querySelector("#episode-subtitles");
const seriesBackLink = document.querySelector("#series-back-link");
const previewController = createPreviewController(
  document.querySelector("#subtitle-preview-dialog")
);

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const INTEGER_PATTERN = /^\d+$/;

function setStatus(message) {
  statusElement.textContent = message;
}

function parseEpisodeNumber(value, minimum) {
  if (!value || !INTEGER_PATTERN.test(value)) {
    return null;
  }

  const number = Number(value);

  return Number.isSafeInteger(number) && number >= minimum
    ? number
    : null;
}

function updateSeriesBackLink(seriesSlug) {
  if (!seriesSlug || !SLUG_PATTERN.test(seriesSlug)) {
    seriesBackLink.href = new URL("index.html", document.baseURI).href;
    seriesBackLink.textContent = "← Back to search";
    return;
  }

  const seriesUrl = new URL("series.html", document.baseURI);
  seriesUrl.searchParams.set("id", seriesSlug);

  seriesBackLink.href = seriesUrl.href;
  seriesBackLink.textContent = "← Back to series";
}

function renderNotFound(message) {
  titleElement.textContent = "Episode not found";
  tmdbSection.hidden = true;
  setStatus(message);

  const label = document.createElement("dt");
  const value = document.createElement("dd");
  label.textContent = "Episode";
  value.textContent = "Not available";
  metadataElement.replaceChildren(label, value);

  const item = document.createElement("li");
  item.textContent = "No subtitle variants are available.";
  subtitlesElement.replaceChildren(item);
}

function appendMetadata(fragment, labelText, valueText) {
  const label = document.createElement("dt");
  const value = document.createElement("dd");

  label.textContent = labelText;
  value.textContent = valueText;
  fragment.append(label, value);
}

function renderMetadata(record) {
  const fragment = document.createDocumentFragment();

  appendMetadata(fragment, "Series", record.title);
  if (record.year !== undefined) {
    appendMetadata(fragment, "Year", String(record.year));
  }

  appendMetadata(fragment, "Season", String(record.season).padStart(2, "0"));
  appendMetadata(fragment, "Episode", String(record.episode).padStart(2, "0"));

  if (record.episodeTitle) {
    appendMetadata(fragment, "Episode title", record.episodeTitle);
  }

  metadataElement.replaceChildren(fragment);
}

function createVariantItem(record) {
  const item = document.createElement("li");
  const description = document.createElement("p");
  const previewButton = document.createElement("button");
  const sourceLink = document.createElement("a");
  const downloadLink = document.createElement("a");
  const fileUrl = new URL(record.file, document.baseURI);
  const language = record.languageName
    ? `${record.languageName} (${record.language})`
    : record.language;
  const details = [language, record.format.toUpperCase()];

  if (record.release) {
    details.push(record.release);
  }

  description.textContent = details.join(" · ");

  previewButton.type = "button";
  previewButton.textContent = "Preview";
  previewButton.classList.add("action-control");
  previewButton.addEventListener("click", () => previewController.open(record));

  sourceLink.href = fileUrl.href;
  sourceLink.target = "_blank";
  sourceLink.rel = "noopener";
  sourceLink.textContent = "Open source";
  sourceLink.classList.add("action-control");

  downloadLink.href = fileUrl.href;
  downloadLink.download = record.file.split("/").at(-1);
  downloadLink.textContent = "Download";
  downloadLink.classList.add("action-control");

  item.append(
    description,
    previewButton,
    " · ",
    sourceLink,
    " · ",
    downloadLink
  );
  return item;
}

async function renderTmdbMetadata(record) {
  try {
    const details = await loadTmdbDetails(record);

    if (!details) {
      tmdbSection.hidden = true;
      return;
    }

    const fragment = document.createDocumentFragment();

    if (details.posterUrl) {
      const poster = document.createElement("img");
      poster.src = details.posterUrl;
      poster.alt = `${details.title || record.title} poster`;
      poster.loading = "lazy";
      fragment.append(poster);
    }

    if (details.overview) {
      const overview = document.createElement("p");
      overview.textContent = details.overview;
      fragment.append(overview);
    }

    if (details.genres.length > 0) {
      const genres = document.createElement("p");
      genres.textContent = `Genres: ${details.genres.join(", ")}`;
      fragment.append(genres);
    }

    if (details.date) {
      const firstAirDate = document.createElement("p");
      firstAirDate.textContent = `First air date: ${details.date}`;
      fragment.append(firstAirDate);
    }

    if (fragment.childNodes.length === 0) {
      tmdbMetadata.replaceChildren();
      tmdbStatus.textContent = "TMDB has no additional details for this series.";
    } else {
      tmdbMetadata.replaceChildren(fragment);
      tmdbStatus.textContent = "Additional information supplied by TMDB.";
    }

    tmdbSection.hidden = false;
  } catch (error) {
    tmdbMetadata.replaceChildren();
    tmdbStatus.textContent = error instanceof Error
      ? `Optional TMDB metadata unavailable: ${error.message} Catalogue information remains available.`
      : "Optional TMDB metadata is unavailable. Catalogue information remains available.";
    tmdbSection.hidden = false;
  }
}

function renderEpisode(records) {
  const firstRecord = records[0];
  const season = String(firstRecord.season).padStart(2, "0");
  const episode = String(firstRecord.episode).padStart(2, "0");
  const episodeCode = `S${season}E${episode}`;

  titleElement.textContent = firstRecord.episodeTitle
    ? `${firstRecord.title} — ${episodeCode}: ${firstRecord.episodeTitle}`
    : `${firstRecord.title} — ${episodeCode}`;

  renderMetadata(firstRecord);
  tmdbSection.hidden = true;
  const tmdbRecord = records.find((record) =>
    Number.isSafeInteger(record.tmdbId) && record.tmdbId > 0
  ) || firstRecord;
  void renderTmdbMetadata(tmdbRecord);

  const fragment = document.createDocumentFragment();
  for (const record of [...records].sort((left, right) =>
    left.language.localeCompare(right.language)
      || left.format.localeCompare(right.format)
      || (left.release || "").localeCompare(right.release || "")
      || left.file.localeCompare(right.file)
  )) {
    fragment.append(createVariantItem(record));
  }

  subtitlesElement.replaceChildren(fragment);
  setStatus(
    `${records.length} subtitle ${records.length === 1 ? "variant is" : "variants are"} available for this episode.`
  );
}

function showLoadError(error) {
  titleElement.textContent = "Episode details";
  metadataElement.replaceChildren();
  subtitlesElement.replaceChildren();

  const message = document.createElement("span");
  message.textContent = error instanceof Error
    ? error.message
    : "The episode details could not be loaded.";

  const retryButton = document.createElement("button");
  retryButton.type = "button";
  retryButton.textContent = "Try again";
  retryButton.addEventListener("click", loadAndRender);

  statusElement.replaceChildren(message, " ", retryButton);
}

async function loadAndRender() {
  setStatus("Loading episode details…");

  try {
    const catalogue = await loadCatalogue();
    const params = new URLSearchParams(window.location.search);
    const seriesSlug = params.get("series");
    const season = parseEpisodeNumber(params.get("season"), 0);
    const episode = parseEpisodeNumber(params.get("episode"), 1);

    updateSeriesBackLink(seriesSlug);

    if (
      !seriesSlug
      || !SLUG_PATTERN.test(seriesSlug)
      || season === null
      || episode === null
    ) {
      renderNotFound("A valid series, season, and episode identifier must be provided. Return to the catalogue or series page to choose an episode.");
      return;
    }

    const records = catalogue.subtitles.filter((record) =>
      record.type === "episode"
      && record.series.slug === seriesSlug
      && record.season === season
      && record.episode === episode
    );

    if (records.length === 0) {
      renderNotFound("This episode is not listed in the archive. Return to its series page or browse the catalogue.");
      return;
    }

    renderEpisode(records);
  } catch (error) {
    showLoadError(error);
  }
}

loadAndRender();
