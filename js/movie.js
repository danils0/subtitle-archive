import { loadCatalogue } from "./data.js";
import { createPreviewController } from "./preview.js";

const titleElement = document.querySelector("#movie-title");
const statusElement = document.querySelector("#movie-status");
const metadataElement = document.querySelector("#movie-metadata");
const subtitlesElement = document.querySelector("#movie-subtitles");
const previewController = createPreviewController(
  document.querySelector("#subtitle-preview-dialog")
);

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const collator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base"
});

function compareVariants(left, right) {
  return collator.compare(left.languageName || left.language, right.languageName || right.language)
    || collator.compare(left.format, right.format)
    || collator.compare(left.release || "", right.release || "")
    || collator.compare(left.file, right.file);
}

function setStatus(message) {
  statusElement.textContent = message;
}

function renderNotFound(message) {
  titleElement.textContent = "Film not found";
  setStatus(message);
  metadataElement.replaceChildren();
  subtitlesElement.replaceChildren();

  const item = document.createElement("li");
  item.textContent = "No subtitle variants are available.";
  subtitlesElement.append(item);
}

function renderMetadata(year) {
  const label = document.createElement("dt");
  const value = document.createElement("dd");

  label.textContent = "Year";
  value.textContent = year === undefined ? "Not available" : String(year);
  metadataElement.replaceChildren(label, value);
}

function createVariantItem(record) {
  const item = document.createElement("li");
  const description = document.createElement("p");
  const previewButton = document.createElement("button");
  const sourceLink = document.createElement("a");
  const downloadLink = document.createElement("a");
  const fileUrl = new URL(record.file, document.baseURI);
  const details = [
    record.languageName
      ? `${record.languageName} (${record.language})`
      : record.language,
    record.format.toUpperCase()
  ];

  if (record.release) {
    details.push(record.release);
  }

  description.textContent = details.join(" · ");

  previewButton.type = "button";
  previewButton.textContent = "Preview";
  previewButton.addEventListener("click", () => previewController.open(record));

  sourceLink.href = fileUrl.href;
  sourceLink.target = "_blank";
  sourceLink.rel = "noopener";
  sourceLink.textContent = "Open source";

  downloadLink.href = fileUrl.href;
  downloadLink.download = record.file.split("/").at(-1);
  downloadLink.textContent = "Download";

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

function renderMovie(records) {
  const movie = records[0];

  titleElement.textContent = movie.title;
  renderMetadata(movie.year);

  const fragment = document.createDocumentFragment();

  for (const record of [...records].sort(compareVariants)) {
    fragment.append(createVariantItem(record));
  }

  subtitlesElement.replaceChildren(fragment);
  setStatus(
    `${records.length} subtitle ${records.length === 1 ? "variant is" : "variants are"} available.`
  );
}

function showLoadError(error) {
  titleElement.textContent = "Film details";
  metadataElement.replaceChildren();
  subtitlesElement.replaceChildren();

  const message = document.createElement("span");
  message.textContent = error instanceof Error
    ? error.message
    : "The film details could not be loaded.";

  const retryButton = document.createElement("button");
  retryButton.type = "button";
  retryButton.textContent = "Try again";
  retryButton.addEventListener("click", loadAndRender);

  statusElement.replaceChildren(message, " ", retryButton);
}

async function loadAndRender() {
  setStatus("Loading film details…");

  try {
    const catalogue = await loadCatalogue();
    const movieSlug = new URLSearchParams(window.location.search).get("id");

    if (!movieSlug || !SLUG_PATTERN.test(movieSlug)) {
      renderNotFound("A valid film identifier was not provided. Return to the catalogue to choose a film.");
      return;
    }

    const records = catalogue.subtitles.filter((record) =>
      record.type === "movie" && record.movie.slug === movieSlug
    );

    if (records.length === 0) {
      renderNotFound("This film is not listed in the archive. Return to the catalogue to choose another film.");
      return;
    }

    renderMovie(records);
  } catch (error) {
    showLoadError(error);
  }
}

loadAndRender();
