// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { MAX_PDF_BYTES } from "../src/lib/pdf-limits.js";
import { readVerifiedGazettePdf } from "../src/lib/server/pdf-response.js";
import { fetchVerifiedGazettePdf } from "../src/lib/server/archive-document.js";
import { GazettePdfSourceError } from "../src/lib/server/archive-document-errors.js";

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

test("wraps invalid official PDF responses in a safe source error code", async () => {
  await assert.rejects(
    fetchVerifiedGazettePdf(
      "https://sikkim.gov.in/uploads/Gazette/test.pdf",
      async () =>
        new Response("<html>upstream error detail</html>", {
          status: 200,
          headers: { "Content-Type": "text/html" },
        }),
    ),
    (error) => {
      assert.ok(error instanceof GazettePdfSourceError);
      assert.equal(error.code, "PDF_UNAVAILABLE_OR_INVALID");
      assert.equal(error.message.includes("upstream error detail"), false);
      return true;
    },
  );
});
