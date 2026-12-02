import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { readCappedPdfBody, validatePdfProxyRequest } from "#lib/pdf-proxy.js";

const MAX_PDF_BYTES = 25 * 1024 * 1024;

export const GET: RequestHandler = async ({ url, request, fetch }) => {
  const validated = validatePdfProxyRequest(
    url.searchParams.get("url") ?? "",
    request.headers.get("range"),
  );

  if (!validated.ok) {
    return json({ error: validated.message }, { status: validated.status });
  }

  const { pdfUrl, range } = validated;

  try {
    const headers = new Headers({
      Accept: "application/pdf",
      "User-Agent": "GazetteDesk/1.0 (public Gazette research interface)",
    });
    if (range) headers.set("Range", range);

    const upstream = await fetch(pdfUrl, {
      method: "GET",
      headers,
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    });

    if (upstream.status !== 200 && upstream.status !== 206) {
      return json(
        {
          error:
            "The official Gazette PDF could not be retrieved (HTTP " +
            upstream.status +
            ").",
        },
        { status: 502 },
      );
    }

    const contentType = upstream.headers.get("content-type") ?? "";
    if (!/^application\/pdf(?:\s*;|$)/i.test(contentType)) {
      return json(
        { error: "The official source did not return a PDF file." },
        { status: 502 },
      );
    }

    const contentLength = Number(upstream.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_PDF_BYTES) {
      return json(
        {
          error:
            "This PDF exceeds the 25 MB preview limit. Open the original source instead.",
        },
        { status: 413 },
      );
    }

    if (!upstream.body) {
      return json(
        { error: "The official source returned an empty PDF response." },
        { status: 502 },
      );
    }

    const pdfBytes = await readCappedPdfBody(upstream.body, MAX_PDF_BYTES);
    if (!pdfBytes) {
      return json(
        {
          error:
            "This PDF exceeds the 25 MB preview limit. Open the original source instead.",
        },
        { status: 413 },
      );
    }

    const pathname = new URL(pdfUrl).pathname;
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

    for (const name of [
      "content-length",
      "content-range",
      "etag",
      "last-modified",
    ]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }

    const responseBody: Uint8Array<ArrayBuffer> = new Uint8Array(
      new ArrayBuffer(pdfBytes.byteLength),
    );
    responseBody.set(pdfBytes);

    return new Response(responseBody, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return json(
      {
        error: timedOut
          ? "The official PDF server took too long to respond. Please try again."
          : "Could not connect to the official Gazette PDF server.",
      },
      { status: 502 },
    );
  }
};
