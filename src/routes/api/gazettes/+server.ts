import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { departments, classifications } from "#lib/gazette-options.ts";
import { parseGazetteListing } from "#lib/gazette-parser.js";
import { validateGazetteQuery } from "#lib/gazette-query.js";

const PORTAL = "https://www.sikkim.gov.in/mygovernment/gazettes";
const ALLOWED_DEPARTMENTS = new Set<string>(
  departments.map((department) => department.id),
);
const ALLOWED_CLASSIFICATIONS = new Set<string>(
  classifications.map((classification) => classification.id),
);
const MAX_PORTAL_HTML_BYTES = 3_000_000;

export const GET: RequestHandler = async ({ url, fetch }) => {
  const query = validateGazetteQuery(
    url.searchParams,
    [...ALLOWED_DEPARTMENTS],
    [...ALLOWED_CLASSIFICATIONS],
  );
  if (!query.ok) {
    return json({ error: query.message }, { status: query.status });
  }

  const { deptId, classificationId, searchTerm, date, page: pageNo } = query;

  const params = new URLSearchParams({
    SDate: date,
    deptId,
    ClassificationID: classificationId,
    SearchTerm: searchTerm,
    PageNo: String(pageNo),
  });

  try {
    const response = await fetch(PORTAL + "?" + params.toString(), {
      headers: {
        "User-Agent": "GazetteDesk/1.0 (public Gazette research interface)",
        Accept: "text/html,application/xhtml+xml",
      },
      credentials: "omit",
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      return json(
        {
          error:
            "The official Gazette portal returned HTTP " +
            response.status +
            ".",
        },
        { status: 502 },
      );
    }

    const contentLength = Number(response.headers.get("content-length") ?? "0");
    if (
      Number.isFinite(contentLength) &&
      contentLength > MAX_PORTAL_HTML_BYTES
    ) {
      return json(
        {
          error: "The official Gazette portal response was unexpectedly large.",
        },
        { status: 502 },
      );
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (
      contentType &&
      !/text\/html|application\/xhtml\+xml/i.test(contentType)
    ) {
      return json(
        {
          error:
            "The official Gazette portal returned an unexpected response format.",
        },
        { status: 502 },
      );
    }

    const html = await response.text();
    if (new TextEncoder().encode(html).byteLength > MAX_PORTAL_HTML_BYTES) {
      return json(
        {
          error: "The official Gazette portal response was unexpectedly large.",
        },
        { status: 502 },
      );
    }

    const parsed = parseGazetteListing(html);
    return json(
      {
        records: parsed.records,
        page: pageNo,
        hasNextPage: parsed.hasNextPage,
        source: PORTAL,
        fetchedAt: new Date().toISOString(),
        note: "Portal listing information is for discovery. Verify each original Gazette PDF before relying on its contents.",
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      },
    );
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    const message = timedOut
      ? "The official portal took too long to respond. Please try again."
      : "Could not connect to the official Gazette portal.";
    return json({ error: message }, { status: 502 });
  }
};

