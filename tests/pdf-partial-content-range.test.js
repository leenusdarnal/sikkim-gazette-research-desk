// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { handlePdfProxyRequest } from "../src/lib/pdf-api.js";
import { isValidPartialContentResponse } from "../src/lib/pdf-proxy.js";

const pdfUrl = "https://www.sikkim.gov.in/uploads/Gazette/test.pdf";

function proxyUrl() {
  const url = new URL("https://gazette.example/api/pdf");
  url.searchParams.set("url", pdfUrl);
  return url;
}

function proxyRequest(range) {
  return new Request("https://gazette.example/api/pdf", {
    headers: range ? { Range: range } : {},
  });
}

test("validates explicit and open-ended PDF byte ranges", () => {
  assert.equal(
    isValidPartialContentResponse("bytes=0-3", "bytes 0-3/10", 4),
    true,
  );
  assert.equal(
    isValidPartialContentResponse("bytes=4-", "bytes 4-9/10", 6),
    true,
  );
  assert.equal(
    isValidPartialContentResponse("bytes=0-1023", "bytes 0-99/100", 100),
    true,
  );
});

test("validates suffix byte ranges", () => {
  assert.equal(
    isValidPartialContentResponse("bytes=-3", "bytes 7-9/10", 3),
    true,
  );
  assert.equal(
    isValidPartialContentResponse("bytes=-20", "bytes 0-9/10", 10),
    true,
  );
});

test("rejects partial responses without a matching request", () => {
  assert.equal(isValidPartialContentResponse(null, "bytes 0-3/10", 4), false);
  assert.equal(isValidPartialContentResponse("bytes=0-3", null, 4), false);
  assert.equal(
    isValidPartialContentResponse("bytes=0-3", "bytes 0-3/10", 0),
    false,
  );
});

test("rejects mismatched offsets, lengths and totals", () => {
  assert.equal(
    isValidPartialContentResponse("bytes=0-3", "bytes 1-4/10", 4),
    false,
  );
  assert.equal(
    isValidPartialContentResponse("bytes=0-3", "bytes 0-3/10", 3),
    false,
  );
  assert.equal(
    isValidPartialContentResponse("bytes=0-3", "bytes 0-3/3", 4),
    false,
  );
});

test("rejects a mismatched upstream 206 range", async () => {
  const response = await handlePdfProxyRequest({
    url: proxyUrl(),
    request: proxyRequest("bytes=0-3"),
    fetchImpl: async () =>
      new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 206,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Range": "bytes 1-4/10",
        },
      }),
  });

  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /invalid byte range/i);
});

test("uses the actual returned byte length instead of upstream Content-Length", async () => {
  const response = await handlePdfProxyRequest({
    url: proxyUrl(),
    request: proxyRequest("bytes=0-3"),
    fetchImpl: async () =>
      new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 206,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Range": "bytes 0-3/10",
          "Content-Length": "999",
        },
      }),
  });

  assert.equal(response.status, 206);
  assert.equal(response.headers.get("content-length"), "4");
  assert.equal((await response.arrayBuffer()).byteLength, 4);
});

test("preserves a valid upstream 206 response", async () => {
  const response = await handlePdfProxyRequest({
    url: proxyUrl(),
    request: proxyRequest("bytes=0-3"),
    fetchImpl: async () =>
      new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 206,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Range": "bytes 0-3/10",
        },
      }),
  });

  assert.equal(response.status, 206);
  assert.equal(response.headers.get("content-range"), "bytes 0-3/10");
  assert.equal((await response.arrayBuffer()).byteLength, 4);
});
