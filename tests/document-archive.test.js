// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { MAX_PDF_BYTES } from "../src/lib/pdf-limits.js";
import { readVerifiedGazettePdf } from "../src/lib/server/pdf-response.js";
import {
  GazettePdfSourceError,
  toGazettePdfSourceError,
} from "../src/lib/server/archive-document-errors.js";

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
    /not complete/,
  );
  await assert.rejects(
    readVerifiedGazettePdf(
      new Response("<html>not a PDF</html>", {
        status: 200,
        headers: { "Content-Type": "text/html" },
      }),
    ),
    /did not return a PDF/,
  );
  await assert.rejects(
    readVerifiedGazettePdf(
      new Response("not a PDF", {
        status: 200,
        headers: { "Content-Type": "application/pdf" },
      }),
    ),
    /valid PDF signature/,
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
    /size is invalid or too large/,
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
    /empty or too large/,
  );
});

test("converts source failures to safe stable codes without retaining details", () => {
  const sourceError = toGazettePdfSourceError(
    new Error("upstream response contained private details"),
  );
  assert.ok(sourceError instanceof GazettePdfSourceError);
  assert.equal(sourceError.code, "PDF_UNAVAILABLE_OR_INVALID");
  assert.equal(sourceError.message.includes("private details"), false);

  const timeoutError = new Error("request timed out");
  timeoutError.name = "TimeoutError";
  assert.equal(toGazettePdfSourceError(timeoutError).code, "PDF_TIMEOUT");

  assert.equal(
    toGazettePdfSourceError(new TypeError("network failure")).code,
    "PDF_SOURCE_UNAVAILABLE",
  );
});
