import { loadCatalogue } from "./data.js";

const form = document.querySelector("#search-form");
const searchInput = document.querySelector("#search-query");
const typeFilter = document.querySelector("#type-filter");
const languageFilter = document.querySelector("#language-filter");
const formatFilter = document.querySelector("#format-filter");
const suggestions = document.querySelector("#title-suggestions");
const resultsTableBody = document.querySelector("#results-table-body");
const resultCount = document.querySelector("#result-count");
const catalogueStatus = document.querySelector("#catalogue-status");

const collator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base"
});

let subtitles = [];

function normalize(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/gu, " ")
    .toLowerCase();
}

function compareText(left, right) {
  return collator.compare(String(left ?? ""), String(right ?? ""));
}

function getSearchableText(record) {
  return [
    record.title,
    record.year,
    record.language,
    record.languageName,
    record.release,
    record.format,
    record.episodeTitle,
    record.season,
    record.episode
  ].filter((value) => value !== undefined && value !== null).join(" ");
}

function compareRecords(left, right) {
  return compareText(left.title, right.title)
    || compareText(right.year ?? 0, left.year ?? 0)
    || compareText(left.type, right.type)
    || (left.season ?? -1) - (right.season ?? -1)
    || (left.episode ?? -1) - (right.episode ?? -1)
    || compareText(left.language, right.language)
    || compareText(left.format, right.format)
    || compareText(left.file, right.file);
}

function populateSuggestions(records) {
  suggestions.replaceChildren();
  const titles = new Set();

  for (const record of records) {
    titles.add(record.title);

    if (record.episodeTitle) {
      titles.add(record.episodeTitle);
    }
  }

  for (const title of [...titles].sort(compareText)) {
    const option = document.createElement("option");
    option.value = title;
    suggestions.append(option);
  }
}

function populateLanguages(records) {
  languageFilter.replaceChildren();
  const allLanguages = document.createElement("option");
  allLanguages.value = "";
  allLanguages.textContent = "All languages";
  languageFilter.append(allLanguages);

  const languages = new Map();

  for (const record of records) {
    const tag = record.language;
    const label = record.languageName
      ? `${record.languageName} (${tag})`
      : tag;

    if (!languages.has(tag) || compareText(label, languages.get(tag)) < 0) {
      languages.set(tag, label);
    }
  }

  for (const [tag, label] of [...languages].sort(([left], [right]) => compareText(left, right))) {
    const option = document.createElement("option");
    option.value = tag;
    option.textContent = label;
    languageFilter.append(option);
  }
}

function getFilteredRecords() {
  const query = normalize(searchInput.value);
  const selectedType = typeFilter.value;
  const selectedLanguage = languageFilter.value;
  const selectedFormat = formatFilter.value;

  return subtitles
    .filter((record) => {
      if (selectedType && record.type !== selectedType) {
        return false;
      }

      if (selectedLanguage && record.language !== selectedLanguage) {
        return false;
      }

      if (selectedFormat && record.format !== selectedFormat) {
        return false;
      }

      return !query || normalize(getSearchableText(record)).includes(query);
    })
    .sort(compareRecords);
}

function createResultRow(record) {
  const row = document.createElement("tr");
  const titleCell = document.createElement("th");
  const titleLink = document.createElement("a");
  const yearCell = document.createElement("td");
  const typeCell = document.createElement("td");
  const episodeCell = document.createElement("td");
  const languageCell = document.createElement("td");
  const formatCell = document.createElement("td");
  const releaseCell = document.createElement("td");
  const detailPage = record.type === "movie" ? "movie.html" : "series.html";
  const detailId = record.type === "movie"
    ? record.movie.slug
    : record.series.slug;
  const detailUrl = new URL(detailPage, document.baseURI);

  detailUrl.searchParams.set("id", detailId);
  titleLink.href = detailUrl.href;
  titleLink.textContent = record.title;
  titleCell.scope = "row";
  titleCell.append(titleLink);

  yearCell.textContent = record.year ? String(record.year) : "—";
  typeCell.textContent = record.type === "movie" ? "Film" : "TV episode";

  if (record.type === "episode") {
    const season = String(record.season).padStart(2, "0");
    const episode = String(record.episode).padStart(2, "0");
    episodeCell.textContent = `S${season}E${episode}${record.episodeTitle ? ` — ${record.episodeTitle}` : ""}`;
  } else {
    episodeCell.textContent = "—";
  }

  languageCell.textContent = record.languageName || record.language;
  formatCell.textContent = record.format.toUpperCase();
  releaseCell.textContent = record.release || "—";
  row.append(titleCell, yearCell, typeCell, episodeCell, languageCell, formatCell, releaseCell);

  return row;
}

function renderResults() {
  const matches = getFilteredRecords();
  const fragment = document.createDocumentFragment();

  resultCount.textContent = `${matches.length} ${matches.length === 1 ? "subtitle" : "subtitles"} found.`;

  if (matches.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 7;
    cell.textContent = subtitles.length === 0
      ? "No subtitles have been added to the archive yet."
      : "No subtitles match your search and filters.";
    row.append(cell);
    fragment.append(row);
  } else {
    for (const record of matches) {
      fragment.append(createResultRow(record));
    }
  }

  resultsTableBody.replaceChildren(fragment);
}

function handleFilterChange() {
  renderResults();
}

function showLoadError(error) {
  resultCount.textContent = "Catalogue unavailable.";
  catalogueStatus.replaceChildren();

  const message = document.createElement("span");
  message.textContent = error instanceof Error
    ? error.message
    : "The catalogue could not be loaded.";

  const retryButton = document.createElement("button");
  retryButton.type = "button";
  retryButton.textContent = "Try again";
  retryButton.addEventListener("click", () => {
    loadAndRender(true);
  });

  catalogueStatus.append(message, " ", retryButton);
  resultsTableBody.replaceChildren();
}

async function loadAndRender(forceReload = false) {
  catalogueStatus.textContent = "Loading archive catalogue…";
  resultCount.textContent = "The catalogue has not loaded yet.";

  try {
    const catalogue = await loadCatalogue({ forceReload });
    subtitles = catalogue.subtitles;

    populateSuggestions(subtitles);
    populateLanguages(subtitles);

    catalogueStatus.textContent = subtitles.length === 0
      ? "The catalogue loaded successfully. No subtitle files are currently listed."
      : `Catalogue loaded: ${subtitles.length} subtitle ${subtitles.length === 1 ? "record" : "records"}.`;

    renderResults();
  } catch (error) {
    showLoadError(error);
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  renderResults();
});

form.addEventListener("reset", () => {
  window.setTimeout(renderResults, 0);
});

searchInput.addEventListener("input", handleFilterChange);
typeFilter.addEventListener("change", handleFilterChange);
languageFilter.addEventListener("change", handleFilterChange);
formatFilter.addEventListener("change", handleFilterChange);

loadAndRender();
