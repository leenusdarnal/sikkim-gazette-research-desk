// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { MAX_PDF_BYTES } from "../src/lib/pdf-limits.js";
import {
  GazettePdfSourceError,
  toGazettePdfSourceError,
} from "../src/lib/server/archive-document-errors.js";
import { handlePdfProxyRequest } from "../src/lib/pdf-api.js";
import { readVerifiedGazettePdf } from "../src/lib/server/pdf-response.js";

test("classifies an unavailable official PDF response with a safe code", async () => {
  await assert.rejects(
    readVerifiedGazettePdf(
      new Response("private upstream error detail", { status: 502 }),
    ),
    (error) =>
      error instanceof GazettePdfSourceError &&
      error.code === "PDF_SOURCE_UNAVAILABLE" &&
      !error.message.includes("private upstream error detail"),
  );
});

test("reads a complete PDF and preserves source response validators", async () => {
  const response = new Response("%PDF-1.7\nGazette fixture", {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      ETag: '"gazette-v1"',
      "Last-Modified": "Wed, 02 Dec 2026 10:00:00 GMT",
    },
  });

  const verified = await readVerifiedGazettePdf(response);
  assert.equal(
    new TextDecoder().decode(verified.bytes),
    "%PDF-1.7\nGazette fixture",
  );
  assert.equal(verified.etag, '"gazette-v1"');
  assert.equal(verified.lastModified, "Wed, 02 Dec 2026 10:00:00 GMT");
});

test("accepts a PDF header within the first 1024 bytes", async () => {
  const response = new Response("comment\n%PDF-1.7\nGazette fixture", {
    status: 200,
    headers: { "Content-Type": "application/pdf" },
  });

  const verified = await readVerifiedGazettePdf(response);
  assert.ok(new TextDecoder().decode(verified.bytes).includes("%PDF-"));
});

test("rejects partial responses, non-PDF content and invalid signatures", async () => {
  await assert.rejects(
    readVerifiedGazettePdf(
      new Response("%PDF-1.7", {
        status: 206,
        headers: { "Content-Type": "application/pdf" },
      }),
    ),
    (error) =>
      error instanceof GazettePdfSourceError && error.code === "PDF_INVALID",
  );
  await assert.rejects(
    readVerifiedGazettePdf(
      new Response("<html>not a PDF</html>", {
        status: 200,
        headers: { "Content-Type": "text/html" },
      }),
    ),
    (error) =>
      error instanceof GazettePdfSourceError && error.code === "PDF_INVALID",
  );
  await assert.rejects(
    readVerifiedGazettePdf(
      new Response("not a PDF", {
        status: 200,
        headers: { "Content-Type": "application/pdf" },
      }),
    ),
    (error) =>
      error instanceof GazettePdfSourceError && error.code === "PDF_INVALID",
  );
});

test("rejects declared and streamed bodies above the shared PDF size cap", async () => {
  await assert.rejects(
    readVerifiedGazettePdf(
      new Response("x", {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Length": String(MAX_PDF_BYTES + 1),
        },
      }),
    ),
    (error) =>
      error instanceof GazettePdfSourceError && error.code === "PDF_INVALID",
  );

  const oversized = new Uint8Array(MAX_PDF_BYTES + 1);
  oversized.set(new TextEncoder().encode("%PDF-"));
  await assert.rejects(
    readVerifiedGazettePdf(
      new Response(oversized, {
        status: 200,
        headers: { "Content-Type": "application/pdf" },
      }),
    ),
    (error) =>
      error instanceof GazettePdfSourceError && error.code === "PDF_INVALID",
  );
});

test("maps only source-boundary errors to safe stable codes", () => {
  const privateSourceError = new Error("private upstream response details");
  const mapped = toGazettePdfSourceError(privateSourceError);
  assert.equal(mapped.code, "PDF_UNAVAILABLE_OR_INVALID");
  assert.equal(mapped.message.includes("private upstream"), false);

  const timeoutError = new Error("private timeout detail");
  timeoutError.name = "TimeoutError";
  assert.equal(toGazettePdfSourceError(timeoutError).code, "PDF_TIMEOUT");

  assert.equal(
    toGazettePdfSourceError(new TypeError("private network detail")).code,
    "PDF_SOURCE_UNAVAILABLE",
  );
});

test(
  "preserves invalid-PDF classification across the proxy-to-archive boundary",
  async () => {
    const url = new URL("https://gazette.example/api/pdf");
    url.searchParams.set(
      "url",
      "https://www.sikkim.gov.in/uploads/Gazette/invalid.pdf",
    );
    const response = await handlePdfProxyRequest({
      url,
      request: new Request(url),
      fetchImpl: async () =>
        new Response("<html>not a PDF</html>", {
          status: 200,
          headers: { "Content-Type": "application/pdf" },
        }),
      onSourceFailure: (cause) => toGazettePdfSourceError(cause),
    });

    assert.equal(response.status, 502);
    assert.equal(
      response.headers.get("x-gazette-pdf-failure-code"),
      "PDF_INVALID",
    );
    await assert.rejects(
      readVerifiedGazettePdf(response),
      (error) =>
        error instanceof GazettePdfSourceError && error.code === "PDF_INVALID",
    );
  },
);

test(
  "preserves upstream-unavailable classification across the proxy-to-archive boundary",
  async () => {
    const url = new URL("https://gazette.example/api/pdf");
    url.searchParams.set(
      "url",
      "https://www.sikkim.gov.in/uploads/Gazette/unavailable.pdf",
    );
    const response = await handlePdfProxyRequest({
      url,
      request: new Request(url),
      fetchImpl: async () => new Response("unavailable", { status: 503 }),
      onSourceFailure: (cause) => toGazettePdfSourceError(cause),
    });

    assert.equal(response.status, 502);
    assert.equal(
      response.headers.get("x-gazette-pdf-failure-code"),
      "PDF_SOURCE_UNAVAILABLE",
    );
    await assert.rejects(
      readVerifiedGazettePdf(response),
      (error) =>
        error instanceof GazettePdfSourceError &&
        error.code === "PDF_SOURCE_UNAVAILABLE",
    );
  },
);
