const API_BASE_URL = "https://api.themoviedb.org/3/";
const IMAGE_BASE_URL = "https://image.tmdb.org/t/p/w342/";
const REQUEST_LANGUAGE = "en-US";
const detailsCache = new Map();

export class TmdbError extends Error {
  constructor(message, code, options = {}) {
    super(message, options);
    this.name = "TmdbError";
    this.code = code;
  }
}

async function getApiKey() {
  try {
    const configuration = await import("./config.js");
    const apiKey = configuration.TMDB_API_KEY;

    return typeof apiKey === "string" && apiKey.trim()
      ? apiKey.trim()
      : null;
  } catch (error) {
    if (error instanceof TypeError || error?.code === "ERR_MODULE_NOT_FOUND") {
      return null;
    }

    // Browsers generally report a missing optional module as a TypeError.
    if (error instanceof Error && /config\.js|failed to fetch dynamically imported module/i.test(error.message)) {
      return null;
    }

    throw new TmdbError(
      "The optional TMDB configuration could not be loaded.",
      "CONFIGURATION_ERROR",
      { cause: error }
    );
  }
}

function getResource(record) {
  if (
    !record
    || !Number.isSafeInteger(record.tmdbId)
    || record.tmdbId <= 0
  ) {
    return null;
  }

  if (record.type === "movie") {
    return "movie";
  }

  if (record.type === "episode") {
    return "tv";
  }

  return null;
}

function createImageUrl(path) {
  if (typeof path !== "string" || !/^\/[A-Za-z0-9._-]+$/.test(path)) {
    return null;
  }

  return new URL(path.slice(1), IMAGE_BASE_URL).href;
}

function normalizeDetails(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new TmdbError(
      "TMDB returned an invalid metadata response.",
      "INVALID_RESPONSE"
    );
  }

  const genres = Array.isArray(data.genres)
    ? data.genres
      .filter((genre) => genre && typeof genre.name === "string")
      .map((genre) => genre.name)
    : [];

  return {
    title: typeof data.title === "string"
      ? data.title
      : typeof data.name === "string"
        ? data.name
        : null,
    overview: typeof data.overview === "string" ? data.overview : "",
    genres,
    date: typeof data.release_date === "string"
      ? data.release_date
      : typeof data.first_air_date === "string"
        ? data.first_air_date
        : "",
    posterUrl: createImageUrl(data.poster_path)
  };
}

async function requestDetails(resource, id, apiKey) {
  const url = new URL(`${resource}/${id}`, API_BASE_URL);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("language", REQUEST_LANGUAGE);

  let response;

  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" }
    });
  } catch (error) {
    throw new TmdbError(
      "TMDB could not be reached. Check the network connection and try again.",
      "NETWORK_ERROR",
      { cause: error }
    );
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new TmdbError(
        "TMDB rejected the API key. Check the local js/config.js configuration.",
        "INVALID_API_KEY"
      );
    }

    if (response.status === 404) {
      throw new TmdbError(
        "TMDB has no matching movie or TV series for this identifier.",
        "NOT_FOUND"
      );
    }

    if (response.status === 429) {
      throw new TmdbError(
        "TMDB rate limit reached. Try loading the metadata again later.",
        "RATE_LIMITED"
      );
    }

    throw new TmdbError(
      `TMDB request failed with HTTP status ${response.status}.`,
      "HTTP_ERROR"
    );
  }

  let data;

  try {
    data = await response.json();
  } catch (error) {
    throw new TmdbError(
      "TMDB returned an unreadable response.",
      "INVALID_RESPONSE",
      { cause: error }
    );
  }

  return normalizeDetails(data);
}

/**
 * Load optional movie or TV-series metadata for a catalogue record.
 * Returns null when no client-side API key or valid TMDB identifier exists.
 */
export async function loadTmdbDetails(record) {
  const resource = getResource(record);

  if (!resource) {
    return null;
  }

  const apiKey = await getApiKey();

  if (!apiKey) {
    return null;
  }

  const cacheKey = `${resource}:${record.tmdbId}`;

  if (!detailsCache.has(cacheKey)) {
    const request = requestDetails(resource, record.tmdbId, apiKey);
    detailsCache.set(cacheKey, request);

    request.catch(() => {
      if (detailsCache.get(cacheKey) === request) {
        detailsCache.delete(cacheKey);
      }
    });
  }

  return detailsCache.get(cacheKey);
}
