import { parseGazetteListing } from "./gazette-parser.js";
import { validateGazetteQuery } from "./gazette-query.js";

const PORTAL = "https://www.sikkim.gov.in/mygovernment/gazettes";
const MAX_PORTAL_HTML_BYTES = 3_000_000;
const MAX_PORTAL_ATTEMPTS = 2;
const RETRYABLE_PORTAL_STATUSES = new Set([429, 500, 502, 503, 504]);
const PORTAL_RETRY_DELAY_MS = 200;

/**
 * Release an upstream stream when its response headers make it unusable.
 * @param {Response} response
 */
async function discardUpstreamBody(response) {
  if (!response.body) return;
  try {
    await response.body.cancel();
  } catch {
    // Preserve the intended gateway error if the stream is already closed.
  }
}

/**
 * Retry only transient portal failures. Rejected response streams are cancelled
 * before waiting, and each attempt receives its own bounded timeout.
 *
 * @param {typeof fetch} fetchImpl
 * @param {string} url
 * @param {RequestInit} init
 * @param {(milliseconds: number) => Promise<void>} sleepImpl
 * @param {{
 *   maxAttempts?: number;
 *   requestTimeoutMs?: number;
 *   deadlineAt?: number | null;
 * }} [options]
 */
async function fetchPortalWithRetry(
  fetchImpl,
  url,
  init,
  sleepImpl,
  {
    maxAttempts = MAX_PORTAL_ATTEMPTS,
    requestTimeoutMs = 15000,
    deadlineAt = null,
  } = {},
) {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const remainingMs =
        deadlineAt === null
          ? requestTimeoutMs
          : Math.min(requestTimeoutMs, deadlineAt - Date.now());
      if (!Number.isFinite(remainingMs) || remainingMs <= 0) {
        const timeout = new Error("The Gazette ingestion time budget expired.");
        timeout.name = "TimeoutError";
        throw timeout;
      }

      const response = await fetchImpl(url, {
        ...init,
        signal: AbortSignal.timeout(Math.max(1, Math.floor(remainingMs))),
      });

      if (
        !RETRYABLE_PORTAL_STATUSES.has(response.status) ||
        attempt === maxAttempts
      ) {
        return response;
      }

      await discardUpstreamBody(response);
    } catch (error) {
      const isTransientNetworkError = error instanceof TypeError;
      if (!isTransientNetworkError || attempt === maxAttempts) {
        throw error;
      }
    }

    await sleepImpl(PORTAL_RETRY_DELAY_MS * attempt);
  }

  throw new Error("The official Gazette portal could not be reached.");
}

/** @param {unknown} body @param {number} [status] @param {Record<string, string>} [headers] */
function jsonResponse(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

/**
 * Handle the Gazette listing request outside the SvelteKit adapter so that the
 * complete HTTP contract can be tested with a deterministic fetch mock.
 *
 * @param {{
 *   url: URL;
 *   fetchImpl: typeof fetch;
 *   allowedDepartments: string[];
 *   allowedClassifications: string[];
 *   now?: () => Date;
 *   sleepImpl?: (milliseconds: number) => Promise<void>;
 *   maxPage?: number;
 *   maxAttempts?: number;
 *   requestTimeoutMs?: number;
 *   deadlineAt?: number | null;
 * }} input
 * @returns {Promise<Response>}
 */
export async function handleGazetteListRequest({
  url,
  fetchImpl,
  allowedDepartments,
  allowedClassifications,
  now = () => new Date(),
  sleepImpl = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
  maxPage = 500,
  maxAttempts = MAX_PORTAL_ATTEMPTS,
  requestTimeoutMs = 15000,
  deadlineAt = null,
}) {
  const query = validateGazetteQuery(
    url.searchParams,
    allowedDepartments,
    allowedClassifications,
    maxPage,
  );

  if (!query.ok) {
    return jsonResponse({ error: query.message }, query.status, {
      "Cache-Control": "no-store",
    });
  }

  const params = new URLSearchParams({
    SDate: query.date,
    deptId: query.deptId,
    ClassificationID: query.classificationId,
    SearchTerm: query.searchTerm,
    PageNo: String(query.page),
  });

  try {
    const upstream = await fetchPortalWithRetry(
      fetchImpl,
      PORTAL + "?" + params.toString(),
      {
        headers: {
          "User-Agent": "GazetteDesk/1.0 (public Gazette research interface)",
          Accept: "text/html,application/xhtml+xml",
        },
        credentials: "omit",
        redirect: "error",
      },
      sleepImpl,
      { maxAttempts, requestTimeoutMs, deadlineAt },
    );

    if (!upstream.ok) {
      await discardUpstreamBody(upstream);
      return jsonResponse(
        {
          error:
            "The official Gazette portal returned HTTP " +
            upstream.status +
            ".",
        },
        502,
        { "Cache-Control": "no-store" },
      );
    }

    const contentLengthHeader = upstream.headers.get("content-length");
    const contentLength = contentLengthHeader ? Number(contentLengthHeader) : 0;
    if (
      !Number.isFinite(contentLength) ||
      contentLength < 0 ||
      contentLength > MAX_PORTAL_HTML_BYTES
    ) {
      await discardUpstreamBody(upstream);
      return jsonResponse(
        {
          error: "The official Gazette portal response was unexpectedly large.",
        },
        502,
        { "Cache-Control": "no-store" },
      );
    }

    const contentType = upstream.headers.get("content-type") ?? "";
    if (
      contentType &&
      !/text\/html|application\/xhtml\+xml/i.test(contentType)
    ) {
      await discardUpstreamBody(upstream);
      return jsonResponse(
        {
          error:
            "The official Gazette portal returned an unexpected response format.",
        },
        502,
        { "Cache-Control": "no-store" },
      );
    }

    const html = await upstream.text();
    if (new TextEncoder().encode(html).byteLength > MAX_PORTAL_HTML_BYTES) {
      return jsonResponse(
        {
          error: "The official Gazette portal response was unexpectedly large.",
        },
        502,
        { "Cache-Control": "no-store" },
      );
    }

    const parsed = parseGazetteListing(html);
    return jsonResponse(
      {
        records: parsed.records,
        page: query.page,
        hasNextPage: parsed.hasNextPage,
        source: PORTAL,
        fetchedAt: now().toISOString(),
        note: "Portal listing information is for discovery. Verify each original Gazette PDF before relying on its contents.",
      },
      200,
      {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    );
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return jsonResponse(
      {
        error: timedOut
          ? "The official portal took too long to respond. Please try again."
          : "Could not connect to the official Gazette portal.",
      },
      502,
      { "Cache-Control": "no-store" },
    );
  }
}
