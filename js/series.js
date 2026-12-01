import { loadCatalogue } from "./data.js";

const titleElement = document.querySelector("#series-title");
const statusElement = document.querySelector("#series-status");
const metadataElement = document.querySelector("#series-metadata");
const seasonsElement = document.querySelector("#series-seasons");

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const collator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base"
});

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
  const label = document.createElement("dt");
  const value = document.createElement("dd");

  label.textContent = "Year";
  value.textContent = year === undefined ? "Not available" : String(year);
  metadataElement.replaceChildren(label, value);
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
  const firstRecord = records[0];
  const item = document.createElement("li");
  const link = document.createElement("a");
  const description = document.createElement("span");
  const episodeUrl = new URL("episode.html", document.baseURI);
  const seasonLabel = String(seasonNumber).padStart(2, "0");
  const episodeLabel = String(episodeNumber).padStart(2, "0");
  const episodeCode = `S${seasonLabel}E${episodeLabel}`;
  const episodeTitle = firstRecord.episodeTitle;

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
    const summary = document.createElement("summary");
    const episodeList = document.createElement("ul");
    const seasonName = seasonNumber === 0
      ? "Specials"
      : `Season ${String(seasonNumber).padStart(2, "0")}`;

    summary.textContent = `${seasonName} (${episodeNumbers.length} ${episodeNumbers.length === 1 ? "episode" : "episodes"})`;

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

function renderSeries(records, seriesSlug) {
  const series = records[0];

  titleElement.textContent = series.title;
  renderMetadata(series.year);
  renderSeasons(seriesSlug, records);

  const episodeKeys = new Set(
    records.map((record) => `${record.season}:${record.episode}`)
  );

  setStatus(
    `${episodeKeys.size} ${episodeKeys.size === 1 ? "episode" : "episodes"} across ${new Set(records.map((record) => record.season)).size} ${new Set(records.map((record) => record.season)).size === 1 ? "season" : "seasons"}.`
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
