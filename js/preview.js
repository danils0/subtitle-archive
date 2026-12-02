const SUPPORTED_FORMATS = new Set(["srt", "ass", "vtt"]);
const MANUAL_ENCODINGS = [
  "windows-1252",
  "windows-1251",
  "shift_jis",
  "euc-kr",
  "gb18030"
];

const BYTE_ORDER_MARKS = [
  { label: "utf-8", bytes: [0xef, 0xbb, 0xbf], offset: 3 },
  { label: "utf-16le", bytes: [0xff, 0xfe], offset: 2 },
  { label: "utf-16be", bytes: [0xfe, 0xff], offset: 2 }
];

export class SubtitlePreviewError extends Error {
  constructor(message, code, cause) {
    super(message);
    this.name = "SubtitlePreviewError";
    this.code = code;

    if (cause !== undefined) {
      this.cause = cause;
    }
  }
}

function toBytes(buffer) {
  if (buffer instanceof ArrayBuffer) {
    return new Uint8Array(buffer);
  }

  if (ArrayBuffer.isView(buffer)) {
    return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  }

  throw new SubtitlePreviewError(
    "Subtitle data must be provided as an ArrayBuffer or typed-array view.",
    "INVALID_DATA"
  );
}

function detectByteOrderMark(bytes) {
  for (const mark of BYTE_ORDER_MARKS) {
    if (mark.bytes.every((byte, index) => bytes[index] === byte)) {
      return mark;
    }
  }

  return null;
}

function normalizeText(text) {
  return text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}

function createDecoder(encoding) {
  try {
    return new TextDecoder(encoding, {
      fatal: true,
      ignoreBOM: true
    });
  } catch (error) {
    if (error instanceof RangeError) {
      throw new SubtitlePreviewError(
        `The browser does not support the "${encoding}" encoding.`,
        "UNSUPPORTED_ENCODING",
        error
      );
    }

    throw new SubtitlePreviewError(
      "A text decoder could not be created for the selected encoding.",
      "DECODER_ERROR",
      error
    );
  }
}

function decodeBytes(bytes, offset, encoding) {
  const decoder = createDecoder(encoding);

  try {
    const text = decoder.decode(bytes.subarray(offset));
    return {
      text: normalizeText(text),
      encoding
    };
  } catch (error) {
    if (error instanceof TypeError) {
      throw new SubtitlePreviewError(
        `The subtitle file contains byte sequences that are invalid for ${encoding}. Try a different encoding.`,
        "DECODE_FAILED",
        error
      );
    }

    throw new SubtitlePreviewError(
      "The subtitle file could not be decoded.",
      "DECODE_FAILED",
      error
    );
  }
}

export function getSupportedManualEncodings() {
  return MANUAL_ENCODINGS.filter((encoding) => {
    try {
      new TextDecoder(encoding);
      return true;
    } catch {
      return false;
    }
  });
}

export function decodeSubtitle(buffer, {
  encodingHint = null,
  encodingOverride = null
} = {}) {
  const bytes = toBytes(buffer);
  const byteOrderMark = detectByteOrderMark(bytes);

  if (encodingOverride) {
    return {
      ...decodeBytes(bytes, byteOrderMark?.offset || 0, encodingOverride),
      source: "manual selection"
    };
  }

  if (byteOrderMark) {
    return {
      ...decodeBytes(bytes, byteOrderMark.offset, byteOrderMark.label),
      source: "byte-order mark"
    };
  }

  if (encodingHint) {
    try {
      return {
        ...decodeBytes(bytes, 0, encodingHint),
        source: "catalogue hint"
      };
    } catch (error) {
      if (
        error.code !== "DECODE_FAILED"
        && error.code !== "UNSUPPORTED_ENCODING"
      ) {
        throw error;
      }
    }
  }

  try {
    return {
      ...decodeBytes(bytes, 0, "utf-8"),
      source: "default UTF-8"
    };
  } catch (error) {
    if (error.code !== "DECODE_FAILED") {
      throw error;
    }

    throw new SubtitlePreviewError(
      "The subtitle text could not be decoded automatically. Choose an encoding to try again.",
      "DECODE_FAILED",
      error
    );
  }
}

function validateSubtitleRecord(record) {
  if (!record || typeof record !== "object") {
    throw new SubtitlePreviewError(
      "A valid subtitle catalogue record is required.",
      "INVALID_RECORD"
    );
  }

  const { file, format } = record;

  if (
    typeof file !== "string"
    || !file.startsWith("subs/")
    || file.startsWith("/")
    || file.includes("\\")
    || file.includes("%")
    || file.includes("?")
    || file.includes("#")
    || file.includes(":")
    || /[\u0000-\u0020\u007f]/.test(file)
  ) {
    throw new SubtitlePreviewError(
      "The subtitle path is not a safe repository-relative path.",
      "INVALID_PATH"
    );
  }

  const segments = file.split("/");
  const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const filename = segments.at(-1);
  const isMoviePath = segments.length === 4
    && segments[0] === "subs"
    && segments[1] === "movies"
    && slugPattern.test(segments[2]);
  const isEpisodePath = segments.length === 5
    && segments[0] === "subs"
    && segments[1] === "tv"
    && slugPattern.test(segments[2])
    && /^season-\d{2,}$/.test(segments[3]);

  if (
    segments.some((segment) => segment === "" || segment === "." || segment === "..")
    || (!isMoviePath && !isEpisodePath)
    || !/^[a-z0-9][a-z0-9.-]*\.(srt|ass|vtt)$/.test(filename)
    || filename.includes("..")
  ) {
    throw new SubtitlePreviewError(
      "The subtitle path is not a valid archive asset path.",
      "INVALID_PATH"
    );
  }

  const extension = filename.slice(filename.lastIndexOf(".") + 1);
  if (!SUPPORTED_FORMATS.has(format) || extension !== format) {
    throw new SubtitlePreviewError(
      "The subtitle format must be SRT, ASS, or WebVTT and match the file extension.",
      "UNSUPPORTED_FORMAT"
    );
  }

  return file;
}

export async function fetchSubtitleBytes(record, { signal } = {}) {
  const file = validateSubtitleRecord(record);
  const fileUrl = new URL(file, document.baseURI);

  if (fileUrl.origin !== window.location.origin) {
    throw new SubtitlePreviewError(
      "Subtitle previews can only load files from this archive.",
      "INVALID_URL"
    );
  }

  let response;

  try {
    response = await fetch(fileUrl.href, { signal });
  } catch (error) {
    if (error && error.name === "AbortError") {
      throw error;
    }

    throw new SubtitlePreviewError(
      "The subtitle file could not be reached. Check your connection and try again.",
      "NETWORK_ERROR",
      error
    );
  }

  if (!response.ok) {
    throw new SubtitlePreviewError(
      `The subtitle request failed with HTTP ${response.status} ${response.statusText}.`,
      "HTTP_ERROR"
    );
  }

  let buffer;

  try {
    buffer = await response.arrayBuffer();
  } catch (error) {
    throw new SubtitlePreviewError(
      "The subtitle response could not be read.",
      "READ_ERROR",
      error
    );
  }

  return {
    bytes: new Uint8Array(buffer),
    file,
    format: record.format,
    encodingHint: record.encoding || null
  };
}

export async function fetchSubtitle(record, options = {}) {
  const { encodingOverride = null, ...fetchOptions } = options;
  const source = await fetchSubtitleBytes(record, fetchOptions);

  return {
    ...decodeSubtitle(source.bytes, {
      encodingHint: source.encodingHint,
      encodingOverride
    }),
    file: source.file,
    format: source.format
  };
}

export function createPreviewController(dialog) {
  if (!dialog || typeof dialog.querySelector !== "function") {
    throw new TypeError("A native dialog element is required for subtitle previews.");
  }

  const metadata = dialog.querySelector("#subtitle-preview-metadata");
  const status = dialog.querySelector("#subtitle-preview-status");
  const recovery = dialog.querySelector("#subtitle-preview-recovery");
  const encodingSelect = dialog.querySelector("#subtitle-preview-encoding");
  const retryButton = dialog.querySelector("#subtitle-preview-retry");
  const textElement = dialog.querySelector("#subtitle-preview-text");

  if (
    !metadata
    || !status
    || !recovery
    || !encodingSelect
    || !retryButton
    || !textElement
  ) {
    throw new Error("The subtitle preview dialog is missing required elements.");
  }

  const manualEncodings = getSupportedManualEncodings();

  for (const encoding of manualEncodings) {
    const option = document.createElement("option");
    option.value = encoding;
    option.textContent = encoding;
    encodingSelect.append(option);
  }

  let activeRecord = null;
  let activeSource = null;
  let requestNumber = 0;

  function setStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  function showDecodingRecovery(message) {
    setStatus(message);
    recovery.hidden = manualEncodings.length === 0;
  }

  async function loadPreview(encodingOverride = null) {
    const request = ++requestNumber;
    setStatus("Loading subtitle preview…");
    recovery.hidden = true;
    textElement.textContent = "";

    try {
      if (!activeSource) {
        const source = await fetchSubtitleBytes(activeRecord);

        if (request !== requestNumber) {
          return;
        }

        activeSource = source;
      }

      if (request !== requestNumber) {
        return;
      }

      const result = decodeSubtitle(activeSource.bytes, {
        encodingHint: activeSource.encodingHint,
        encodingOverride
      });

      textElement.textContent = result.text;
      setStatus("");
      recovery.hidden = true;
    } catch (error) {
      if (request !== requestNumber) {
        return;
      }

      if (error && error.name === "AbortError") {
        return;
      }

      textElement.textContent = "";

      const message = error instanceof Error
        ? error.message
        : "The subtitle preview could not be loaded.";

      if (error?.code === "DECODE_FAILED") {
        showDecodingRecovery(message);
      } else {
        recovery.hidden = true;
        setStatus(message);
      }
    }
  }

  retryButton.addEventListener("click", () => {
    if (activeRecord && !recovery.hidden && encodingSelect.value) {
      loadPreview(encodingSelect.value);
    }
  });

  function open(record) {
    activeRecord = record;
    activeSource = null;
    requestNumber += 1;

    const language = record.languageName
      ? `${record.languageName} (${record.language})`
      : record.language;

    metadata.textContent = `${language} · ${record.format.toUpperCase()}`;
    setStatus("Loading subtitle preview…");
    recovery.hidden = true;
    textElement.textContent = "";
    encodingSelect.selectedIndex = 0;

    if (typeof dialog.showModal !== "function") {
      setStatus("This browser does not support the preview dialog. Use Open source or Download beside this subtitle variant.");
      return;
    }

    if (!dialog.open) {
      dialog.showModal();
    }

    loadPreview();
  }

  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) {
      return;
    }

    const bounds = dialog.getBoundingClientRect();
    const clickedOutside = event.clientX < bounds.left
      || event.clientX > bounds.right
      || event.clientY < bounds.top
      || event.clientY > bounds.bottom;

    if (clickedOutside) {
      dialog.close();
    }
  });

  dialog.addEventListener("close", () => {
    requestNumber += 1;
    activeRecord = null;
    activeSource = null;
  });

  return { open };
}
