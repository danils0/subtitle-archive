import { loadCatalogue } from "./data.js";
import { loadTmdbDetails } from "./tmdb.js";

const titleElement = document.querySelector("#series-title");
const statusElement = document.querySelector("#series-status");
const metadataElement = document.querySelector("#series-metadata");
const tmdbSection = document.querySelector("#tmdb-section");
const tmdbStatus = document.querySelector("#tmdb-status");
const tmdbMetadata = document.querySelector("#tmdb-metadata");
const seasonsElement = document.querySelector("#series-seasons");

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function setStatus(message) {
  statusElement.textContent = message;
}

function renderNotFound(message) {
  titleElement.textContent = "TV series not found";
  setStatus(message);
  metadataElement.replaceChildren();

  const paragraph = document.createElement("p");
  paragraph.textContent = "No seasons or episodes are available.";
  seasonsElement.replaceChildren(paragraph);
}

function renderMetadata(year) {
  metadataElement.replaceChildren();

  if (!Number.isSafeInteger(year)) {
    return;
  }

  const label = document.createElement("dt");
  const value = document.createElement("dd");

  label.textContent = "Year";
  value.textContent = String(year);
  metadataElement.append(label, value);
}

function groupEpisodes(records) {
  const seasons = new Map();

  for (const record of records) {
    if (!seasons.has(record.season)) {
      seasons.set(record.season, new Map());
    }

    const episodes = seasons.get(record.season);

    if (!episodes.has(record.episode)) {
      episodes.set(record.episode, []);
    }

    episodes.get(record.episode).push(record);
  }

  return seasons;
}

function createEpisodeLink(seriesSlug, seasonNumber, episodeNumber, records) {
  const item = document.createElement("li");
  const link = document.createElement("a");
  const description = document.createElement("span");
  const episodeUrl = new URL("episode.html", document.baseURI);
  const seasonLabel = String(seasonNumber).padStart(2, "0");
  const episodeLabel = String(episodeNumber).padStart(2, "0");
  const episodeCode = `S${seasonLabel}E${episodeLabel}`;
  const episodeTitle = records
    .map((record) => record.episodeTitle)
    .find((title) => typeof title === "string" && title.trim().length > 0)
    ?.trim();

  episodeUrl.searchParams.set("series", seriesSlug);
  episodeUrl.searchParams.set("season", String(seasonNumber));
  episodeUrl.searchParams.set("episode", String(episodeNumber));

  link.href = episodeUrl.href;
  link.textContent = episodeTitle
    ? `${episodeCode} — ${episodeTitle}`
    : episodeCode;

  description.textContent = ` (${records.length} subtitle ${records.length === 1 ? "variant" : "variants"})`;
  item.append(link, description);

  return item;
}

function renderSeasons(seriesSlug, records) {
  const seasons = groupEpisodes(records);
  const fragment = document.createDocumentFragment();
  const seasonNumbers = [...seasons.keys()].sort((left, right) => left - right);

  for (const seasonNumber of seasonNumbers) {
    const episodes = seasons.get(seasonNumber);
    const episodeNumbers = [...episodes.keys()].sort((left, right) => left - right);
    const details = document.createElement("details");
    details.open = seasonNumbers.length === 1;
    const summary = document.createElement("summary");
    const episodeList = document.createElement("ul");
    const seasonName = seasonNumber === 0
      ? "Specials"
      : `Season ${seasonNumber}`;

    summary.textContent = `${seasonName} — ${episodeNumbers.length} ${episodeNumbers.length === 1 ? "episode" : "episodes"}`;

    for (const episodeNumber of episodeNumbers) {
      episodeList.append(
        createEpisodeLink(
          seriesSlug,
          seasonNumber,
          episodeNumber,
          episodes.get(episodeNumber)
        )
      );
    }

    details.append(summary, episodeList);
    fragment.append(details);
  }

  seasonsElement.replaceChildren(fragment);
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

function renderSeries(records, seriesSlug) {
  const series = records[0];

  titleElement.textContent = series.title;
  renderMetadata(series.year);
  tmdbSection.hidden = true;
  const tmdbRecord = records.find((record) =>
    Number.isSafeInteger(record.tmdbId) && record.tmdbId > 0
  ) || series;
  void renderTmdbMetadata(tmdbRecord);
  renderSeasons(seriesSlug, records);

  const episodeKeys = new Set(
    records.map((record) => `${record.season}:${record.episode}`)
  );
  const episodeCount = episodeKeys.size;

  setStatus(
    `${episodeCount} ${episodeCount === 1 ? "episode" : "episodes"} with subtitles in the archive.`
  );
}

function showLoadError(error) {
  titleElement.textContent = "TV series";
  metadataElement.replaceChildren();
  seasonsElement.replaceChildren();

  const message = document.createElement("span");
  message.textContent = error instanceof Error
    ? error.message
    : "The series details could not be loaded.";

  const retryButton = document.createElement("button");
  retryButton.type = "button";
  retryButton.textContent = "Try again";
  retryButton.addEventListener("click", loadAndRender);

  statusElement.replaceChildren(message, " ", retryButton);
}

async function loadAndRender() {
  setStatus("Loading series details…");

  try {
    const catalogue = await loadCatalogue();
    const seriesSlug = new URLSearchParams(window.location.search).get("id");

    if (!seriesSlug || !SLUG_PATTERN.test(seriesSlug)) {
      renderNotFound("A valid series identifier was not provided. Return to the catalogue to choose a series.");
      return;
    }

    const records = catalogue.subtitles.filter((record) =>
      record.type === "episode" && record.series.slug === seriesSlug
    );

    if (records.length === 0) {
      renderNotFound("This series is not listed in the archive. Return to the catalogue to choose another series.");
      return;
    }

    renderSeries(records, seriesSlug);
  } catch (error) {
    showLoadError(error);
  }
}

loadAndRender();
