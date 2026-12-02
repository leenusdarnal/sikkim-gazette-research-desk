// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { handlePdfProxyRequest } from "../src/lib/pdf-api.js";

const pdfUrl = "https://www.sikkim.gov.in/uploads/Gazette/test.pdf";

function proxyUrl() {
  const url = new URL("https://gazette.example/api/pdf");
  url.searchParams.set("url", pdfUrl);
  return url;
}

function upstreamResponse({ status = 200, contentType = "application/pdf" } = {}) {
  let cancelled = false;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array([37, 80, 68, 70]));
    },
    cancel() {
      cancelled = true;
    },
  });

  return {
    response: new Response(body, {
      status,
      headers: { "Content-Type": contentType },
    }),
    wasCancelled: () => cancelled,
  };
}

test("cancels an upstream body when the source does not return a PDF", async () => {
  const upstream = upstreamResponse({ contentType: "text/html" });
  const response = await handlePdfProxyRequest({
    url: proxyUrl(),
    request: new Request("https://gazette.example/api/pdf"),
    fetchImpl: async () => upstream.response,
  });

  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /did not return a PDF/i);
  assert.equal(upstream.wasCancelled(), true);
});

test("cancels an upstream body when the official source returns an error", async () => {
  const upstream = upstreamResponse({ status: 503 });
  const response = await handlePdfProxyRequest({
    url: proxyUrl(),
    request: new Request("https://gazette.example/api/pdf"),
    fetchImpl: async () => upstream.response,
  });

  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /HTTP 503/);
  assert.equal(upstream.wasCancelled(), true);
});
