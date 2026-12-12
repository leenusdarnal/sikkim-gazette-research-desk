import { MAX_PDF_BYTES } from "./pdf-limits.js";
import {
  hasPdfSignature,
  isValidPartialContentResponse,
  readCappedPdfBody,
  resolveOfficialPdfRedirect,
  validatePdfProxyRequest,
} from "./pdf-proxy.js";

const MAX_REDIRECTS = 2;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

/**
 * Release an upstream response body when its headers make it unusable.
 * This matters for streamed responses: returning an error without cancelling
 * the body can leave the upstream connection and its resources occupied.
 *
 * @param {Response} response
 */
async function discardUpstreamBody(response) {
  if (!response.body) return;
  try {
    await response.body.cancel();
  } catch {
    // The response is already unusable; preserve the intended proxy error.
  }
}

/** @param {unknown} body @param {number} [status] @param {string} [failureCode] */
function jsonResponse(body, status = 200, failureCode) {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (failureCode) headers.set("X-Gazette-Pdf-Failure-Code", failureCode);
  return new Response(JSON.stringify(body), { status, headers });
}

/**
 * Handle the restricted official-PDF proxy independently of SvelteKit so the
 * URL, redirect, range, content-type and size contract can be integration-tested.
 *
 * @param {{
 * url: URL; request: Request; fetchImpl: typeof fetch;
 * onSourceFailure?: (cause: unknown) => Error;
 * }} input
 * @returns {Promise<Response>}
 */
export async function handlePdfProxyRequest({
  url,
  request,
  fetchImpl,
  onSourceFailure,
}) {
  const validated = validatePdfProxyRequest(
    url.searchParams.get("url") ?? "",
    request.headers.get("range"),
  );

  if (!validated.ok) {
    return jsonResponse({ error: validated.message }, validated.status);
  }

  const { pdfUrl, range } = validated;

  try {
    /** @param {string} sourceUrl @param {RequestInit} init */
    const fetchSource = async (sourceUrl, init) => {
      try {
        return await fetchImpl(sourceUrl, init);
      } catch (cause) {
        if (onSourceFailure) throw onSourceFailure(cause);
        throw cause;
      }
    };
    /** @param {ReadableStream<Uint8Array> | null} body */
    const readSourceBody = async (body) => {
      try {
        return await readCappedPdfBody(body, MAX_PDF_BYTES);
      } catch (cause) {
        if (onSourceFailure) throw onSourceFailure(cause);
        throw cause;
      }
    };
    const headers = new Headers({
      Accept: "application/pdf",
      "User-Agent": "GazetteDesk/1.0 (public Gazette research interface)",
    });
    if (range) headers.set("Range", range);

    let upstreamUrl = pdfUrl;
    let upstream = await fetchSource(upstreamUrl, {
      method: "GET",
      headers,
      credentials: "omit",
      redirect: "manual",
      signal: AbortSignal.timeout(20000),
    });

    let redirects = 0;
    while (REDIRECT_STATUSES.has(upstream.status)) {
      const nextUrl = resolveOfficialPdfRedirect(
        upstreamUrl,
        upstream.headers.get("location"),
      );

      if (!nextUrl || redirects >= MAX_REDIRECTS) {
        if (upstream.body) await upstream.body.cancel();
        return jsonResponse(
          {
            error:
              "The official PDF redirected outside the permitted Gazette source path or exceeded the redirect limit.",
          },
          502,
          "PDF_UNAVAILABLE_OR_INVALID",
        );
      }

      await discardUpstreamBody(upstream);
      upstreamUrl = nextUrl;
      redirects += 1;
      upstream = await fetchSource(upstreamUrl, {
        method: "GET",
        headers,
        credentials: "omit",
        redirect: "manual",
        signal: AbortSignal.timeout(20000),
      });
    }

    if (upstream.status !== 200 && upstream.status !== 206) {
      await discardUpstreamBody(upstream);
      return jsonResponse(
        {
          error:
            "The official Gazette PDF could not be retrieved (HTTP " +
            upstream.status +
            ").",
        },
        502,
        "PDF_SOURCE_UNAVAILABLE",
      );
    }

    const contentType = upstream.headers.get("content-type") ?? "";
    if (!/^application\/pdf(?:\s*;|$)/i.test(contentType)) {
      await discardUpstreamBody(upstream);
      return jsonResponse(
        { error: "The official source did not return a PDF file." },
        502,
        "PDF_INVALID",
      );
    }

    const contentLengthHeader = upstream.headers.get("content-length");
    const contentLength = contentLengthHeader ? Number(contentLengthHeader) : 0;
    if (
      !Number.isFinite(contentLength) ||
      contentLength < 0 ||
      contentLength > MAX_PDF_BYTES
    ) {
      await discardUpstreamBody(upstream);
      return jsonResponse(
        {
          error:
            "This PDF exceeds the 25 MB preview limit. Open the original source instead.",
        },
        413,
        "PDF_INVALID",
      );
    }

    if (!upstream.body) {
      return jsonResponse(
        { error: "The official source returned an empty PDF response." },
        502,
        "PDF_INVALID",
      );
    }

    const pdfBytes = await readSourceBody(upstream.body);
    if (!pdfBytes) {
      return jsonResponse(
        {
          error:
            "This PDF exceeds the 25 MB preview limit. Open the original source instead.",
        },
        413,
        "PDF_INVALID",
      );
    }

    if (
      upstream.status === 206 &&
      !isValidPartialContentResponse(
        range,
        upstream.headers.get("content-range"),
        pdfBytes.byteLength,
      )
    ) {
      return jsonResponse(
        { error: "The official PDF server returned an invalid byte range." },
        502,
        "PDF_INVALID",
      );
    }

    const startsAtDocumentBeginning =
      upstream.status === 200 ||
      (upstream.status === 206 && /^bytes=0-/.test(range ?? ""));
    if (
      startsAtDocumentBeginning &&
      pdfBytes.byteLength >= 5 &&
      !hasPdfSignature(pdfBytes)
    ) {
      return jsonResponse(
        { error: "The official source did not return a valid PDF file." },
        502,
        "PDF_INVALID",
      );
    }

    const pathname = new URL(upstreamUrl).pathname;
    const filename = pathname
      .slice(pathname.lastIndexOf("/") + 1)
      .replace(/[^A-Za-z0-9._-]/g, "");
    const responseHeaders = new Headers({
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="' + filename + '"',
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      "Accept-Ranges": upstream.headers.get("accept-ranges") ?? "bytes",
    });

    responseHeaders.set("Content-Length", String(pdfBytes.byteLength));

    for (const name of ["content-range", "etag", "last-modified"]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }

    const responseBody = new Uint8Array(pdfBytes.byteLength);
    responseBody.set(pdfBytes);

    return new Response(responseBody, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (error) {
    if (onSourceFailure) throw error;
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return jsonResponse(
      {
        error: timedOut
          ? "The official PDF server took too long to respond. Please try again."
          : "Could not connect to the official Gazette PDF server.",
      },
      502,
    );
  }
}
