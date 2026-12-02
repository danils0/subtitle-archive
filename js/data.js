const CATALOGUE_URL = new URL("../data/subtitles.json", import.meta.url);
const SUPPORTED_FORMATS = new Set(["srt", "ass", "vtt"]);
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

let cachedUrl = null;
let cachedCatalogue = null;
let pendingLoad = null;

export class CatalogueError extends Error {
  constructor(message, code, cause) {
    super(message);
    this.name = "CatalogueError";
    this.code = code;

    if (cause !== undefined) {
      this.cause = cause;
    }
  }
}

function isPlainObject(value) {
  return value !== null
    && typeof value === "object"
    && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidDate(value) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);

  return !Number.isNaN(parsed.getTime())
    && parsed.toISOString().slice(0, 10) === value;
}

function isValidSlug(value) {
  return typeof value === "string" && SLUG_PATTERN.test(value);
}

function isValidOptionalString(record, field) {
  return !Object.hasOwn(record, field) || isNonEmptyString(record[field]);
}

function isValidOptionalInteger(record, field, minimum = 1) {
  return !Object.hasOwn(record, field)
    || (Number.isInteger(record[field]) && record[field] >= minimum);
}

function expectedSeasonDirectory(season) {
  return String(season).padStart(2, "0");
}

function validateSubtitlePath(record) {
  const file = record.file;

  if (
    typeof file !== "string"
    || file.length === 0
    || file.startsWith("/")
    || file.includes("\\")
    || file.includes("%")
    || file.includes("?")
    || file.includes("#")
    || file.includes(":")
    || /[\u0000-\u001f\u007f\s]/.test(file)
  ) {
    return "file must be a normalized repository-relative path";
  }

  const segments = file.split("/");

  if (
    segments.some((segment) => segment === "" || segment === "." || segment === "..")
    || segments.length < 4
  ) {
    return "file path contains an invalid path segment";
  }

  const filename = segments.at(-1);

  if (!/^[a-z0-9][a-z0-9.-]*\.(srt|ass|vtt)$/.test(filename) || filename.includes("..")) {
    return "file must have a safe lowercase filename and a supported extension";
  }

  const extension = filename.slice(filename.lastIndexOf(".") + 1);

  if (!SUPPORTED_FORMATS.has(record.format) || extension !== record.format) {
    return "format must be srt, ass, or vtt and match the file extension";
  }

  if (record.type === "movie") {
    if (
      segments.length !== 4
      || segments[0] !== "subs"
      || segments[1] !== "movies"
      || segments[2] !== record.movie.slug
    ) {
      return "movie file must be inside subs/movies/<movie-slug>/";
    }
  } else {
    const seasonDirectory = `season-${expectedSeasonDirectory(record.season)}`;

    if (
      segments.length !== 5
      || segments[0] !== "subs"
      || segments[1] !== "tv"
      || segments[2] !== record.series.slug
      || segments[3] !== seasonDirectory
    ) {
      return "episode file must be inside the matching subs/tv/<series-slug>/season-<NN>/ directory";
    }
  }

  return null;
}

function validateRecord(record) {
  if (!isPlainObject(record)) {
    return "record must be an object";
  }

  for (const field of ["id", "type", "title", "language", "format", "file", "addedAt"]) {
    if (!isNonEmptyString(record[field])) {
      return `required field "${field}" must be a non-empty string`;
    }
  }

  if (record.type !== "movie" && record.type !== "episode") {
    return 'type must be either "movie" or "episode"';
  }

  if (!isValidDate(record.addedAt)) {
    return "addedAt must be a valid YYYY-MM-DD date";
  }

  if (!isValidOptionalInteger(record, "year")) {
    return "year must be a positive integer when provided";
  }

  if (!isValidOptionalInteger(record, "tmdbId")) {
    return "tmdbId must be a positive integer when provided";
  }

  for (const field of ["languageName", "release", "source", "encoding"]) {
    if (!isValidOptionalString(record, field)) {
      return `optional field "${field}" must be a non-empty string when provided`;
    }
  }

  if (Object.hasOwn(record, "episodeTitle") && typeof record.episodeTitle !== "string") {
    return 'optional field "episodeTitle" must be a string when provided';
  }

  if (record.type === "movie") {
    if (!isPlainObject(record.movie) || !isValidSlug(record.movie.slug)) {
      return "movie records require a movie.slug using lowercase letters, digits, and hyphens";
    }

    if (
      Object.hasOwn(record, "series")
      || Object.hasOwn(record, "season")
      || Object.hasOwn(record, "episode")
      || Object.hasOwn(record, "episodeTitle")
    ) {
      return "movie records must not contain television episode fields";
    }
  } else {
    if (!isPlainObject(record.series) || !isValidSlug(record.series.slug)) {
      return "episode records require a series.slug using lowercase letters, digits, and hyphens";
    }

    if (!Number.isInteger(record.season) || record.season < 0) {
      return "episode records require a non-negative integer season";
    }

    if (!Number.isInteger(record.episode) || record.episode < 1) {
      return "episode records require a positive integer episode number";
    }

    if (Object.hasOwn(record, "movie")) {
      return "episode records must not contain a movie field";
    }
  }

  const pathError = validateSubtitlePath(record);

  if (pathError) {
    return pathError;
  }

  return null;
}

function copyValidRecord(record) {
  const result = {
    id: record.id,
    type: record.type,
    title: record.title,
    language: record.language,
    format: record.format,
    file: record.file,
    addedAt: record.addedAt
  };

  for (const field of [
    "year",
    "languageName",
    "release",
    "source",
    "encoding",
    "tmdbId",
    "episodeTitle"
  ]) {
    if (Object.hasOwn(record, field)) {
      result[field] = record[field];
    }
  }

  if (record.type === "movie") {
    result.movie = { slug: record.movie.slug };
  } else {
    result.series = { slug: record.series.slug };
    result.season = record.season;
    result.episode = record.episode;
  }

  return result;
}

export function validateCatalogue(data) {
  if (!isPlainObject(data)) {
    throw new CatalogueError("Catalogue must be a JSON object.", "INVALID_CATALOGUE");
  }

  if (!Number.isInteger(data.schemaVersion)) {
    throw new CatalogueError(
      "Catalogue schemaVersion must be an integer.",
      "INVALID_CATALOGUE"
    );
  }

  if (data.schemaVersion !== 1) {
    throw new CatalogueError(
      `Unsupported catalogue schema version: ${data.schemaVersion}. This site supports version 1.`,
      "UNSUPPORTED_SCHEMA_VERSION"
    );
  }

  if (!isValidDate(data.updatedAt) || !Array.isArray(data.subtitles)) {
    throw new CatalogueError(
      "Catalogue must contain a valid updatedAt date and a subtitles array.",
      "INVALID_CATALOGUE"
    );
  }

  const subtitles = [];
  const invalidRecords = [];
  const seenIds = new Set();
  const seenFiles = new Set();

  data.subtitles.forEach((record, index) => {
    const recordError = validateRecord(record);

    if (recordError) {
      invalidRecords.push({ index, reason: recordError });
      return;
    }

    if (seenIds.has(record.id)) {
      invalidRecords.push({ index, reason: `duplicate id "${record.id}"` });
      return;
    }

    if (seenFiles.has(record.file)) {
      invalidRecords.push({ index, reason: `duplicate file path "${record.file}"` });
      return;
    }

    seenIds.add(record.id);
    seenFiles.add(record.file);
    subtitles.push(copyValidRecord(record));
  });

  return {
    schemaVersion: data.schemaVersion,
    updatedAt: data.updatedAt,
    subtitles,
    invalidRecords
  };
}

export async function loadCatalogue({
  url = CATALOGUE_URL,
  forceReload = false
} = {}) {
  const requestUrl = url instanceof URL ? url.href : String(url);

  if (forceReload || requestUrl !== cachedUrl) {
    cachedUrl = requestUrl;
    cachedCatalogue = null;
    pendingLoad = null;
  }

  if (cachedCatalogue) {
    return cachedCatalogue;
  }

  if (pendingLoad) {
    return pendingLoad;
  }

  pendingLoad = (async () => {
    let response;

    try {
      response = await fetch(requestUrl, {
        headers: { Accept: "application/json" }
      });
    } catch (error) {
      throw new CatalogueError(
        "Could not reach the subtitle catalogue. Check your connection and try again.",
        "NETWORK_ERROR",
        error
      );
    }

    if (!response.ok) {
      throw new CatalogueError(
        `Catalogue request failed with HTTP ${response.status} ${response.statusText}.`,
        "HTTP_ERROR"
      );
    }

    let data;

    try {
      data = await response.json();
    } catch (error) {
      throw new CatalogueError(
        "The catalogue response is not valid JSON.",
        "JSON_PARSE_ERROR",
        error
      );
    }

    const catalogue = validateCatalogue(data);

    for (const invalid of catalogue.invalidRecords) {
      console.warn(
        `Subtitle catalogue: skipped record at index ${invalid.index}: ${invalid.reason}`
      );
    }

    cachedCatalogue = {
      schemaVersion: catalogue.schemaVersion,
      updatedAt: catalogue.updatedAt,
      subtitles: catalogue.subtitles
    };

    return cachedCatalogue;
  })();

  try {
    return await pendingLoad;
  } catch (error) {
    pendingLoad = null;
    cachedCatalogue = null;
    throw error;
  }
}
