import { safePdfUrl } from "./gazette-parser.js";

const MAX_RANGE_LENGTH = 128;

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
