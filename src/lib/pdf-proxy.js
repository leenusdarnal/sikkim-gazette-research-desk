import { safePdfUrl } from "./gazette-parser.js";

const MAX_RANGE_LENGTH = 128;

/**
 * Check the PDF magic marker near the beginning of a complete or initial-range
 * response. PDF files may contain a short header preamble before the marker.
 *
 * @param {Uint8Array} bytes
 * @returns {boolean}
 */
export function hasPdfSignature(bytes) {
  return (
    bytes instanceof Uint8Array &&
    bytes.byteLength >= 5 &&
    new TextDecoder().decode(bytes.subarray(0, 1024)).includes("%PDF-")
  );
}

/**
 * Validate an untrusted PDF proxy URL and a single byte range.
 *
 * @param {string} rawUrl
 * @param {string | null} range
 * @returns {{ ok: true; pdfUrl: string; range: string | null } | { ok: false; status: 400; message: string }}
 */
export function validatePdfProxyRequest(rawUrl, range) {
  const pdfUrl = safePdfUrl(rawUrl);
  if (!pdfUrl) {
    return {
      ok: false,
      status: 400,
      message: "Only official Sikkim Gazette PDF links can be opened.",
    };
  }

  if (
    range &&
    (range.length > MAX_RANGE_LENGTH || !/^bytes=(?:\d+-\d*|-\d+)$/.test(range))
  ) {
    return {
      ok: false,
      status: 400,
      message: "The requested PDF range is invalid.",
    };
  }

  return { ok: true, pdfUrl, range };
}

/**
 * Resolve a redirect only when its destination remains an approved Gazette PDF.
 *
 * @param {string} currentUrl
 * @param {string | null} location
 * @returns {string | null}
 */
export function resolveOfficialPdfRedirect(currentUrl, location) {
  if (!location) return null;
  try {
    return safePdfUrl(new URL(location, currentUrl).toString());
  } catch {
    return null;
  }
}

/**
 * Read a response body without allowing an upstream server to exceed our cap.
 *
 * @param {ReadableStream<Uint8Array> | null} stream
 * @param {number} maxBytes
 * @returns {Promise<Uint8Array | null>}
 */
export async function readCappedPdfBody(stream, maxBytes) {
  if (!stream || !Number.isInteger(maxBytes) || maxBytes < 1) return null;

  const reader = stream.getReader();
  const chunks = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel("PDF exceeds the configured preview limit.");
        return null;
      }

      chunks.push(value);
    }
  } catch (error) {
    try {
      await reader.cancel(error);
    } catch {
      // Preserve the original stream error.
    }
    throw error;
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/**
 * Validate that an upstream 206 response matches the requested single byte
 * range and that its body length agrees with Content-Range.
 *
 * @param {string | null} requestedRange
 * @param {string | null} contentRange
 * @param {number} byteLength
 * @returns {boolean}
 */
export function isValidPartialContentResponse(
  requestedRange,
  contentRange,
  byteLength,
) {
  if (!requestedRange || !Number.isSafeInteger(byteLength) || byteLength < 1) {
    return false;
  }

  const contentMatch = /^bytes (\d+)-(\d+)\/(\d+)$/i.exec(contentRange ?? "");
  if (!contentMatch) return false;

  const start = Number(contentMatch[1]);
  const end = Number(contentMatch[2]);
  const total = Number(contentMatch[3]);
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    !Number.isSafeInteger(total) ||
    start < 0 ||
    end < start ||
    total <= end ||
    byteLength !== end - start + 1
  ) {
    return false;
  }

  const explicitRange = /^bytes=(\d+)-(\d*)$/.exec(requestedRange);
  if (explicitRange) {
    const requestedStart = Number(explicitRange[1]);
    const requestedEnd = explicitRange[2]
      ? Number(explicitRange[2])
      : total - 1;
    if (
      !Number.isSafeInteger(requestedStart) ||
      !Number.isSafeInteger(requestedEnd) ||
      requestedStart >= total ||
      requestedEnd < requestedStart
    ) {
      return false;
    }

    return (
      start === requestedStart && end === Math.min(requestedEnd, total - 1)
    );
  }

  const suffixRange = /^bytes=-(\d+)$/.exec(requestedRange);
  if (!suffixRange) return false;

  const suffixLength = Number(suffixRange[1]);
  if (!Number.isSafeInteger(suffixLength) || suffixLength < 1) return false;

  return start === Math.max(0, total - suffixLength) && end === total - 1;
}
