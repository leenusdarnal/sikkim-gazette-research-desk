// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { handlePdfProxyRequest } from "../src/lib/pdf-api.js";
import { GazettePdfSourceError } from "../src/lib/server/archive-document-errors.js";

const pdfUrl = "https://www.sikkim.gov.in/uploads/Gazette/test.pdf";

function proxyUrl() {
  const url = new URL("https://gazette.example/api/pdf");
  url.searchParams.set("url", pdfUrl);
  return url;
}

function upstreamResponse({
  status = 200,
  contentType = "application/pdf",
} = {}) {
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

test("rejects a response labelled PDF when its body has no PDF signature", async () => {
  const response = await handlePdfProxyRequest({
    url: proxyUrl(),
    request: new Request("https://gazette.example/api/pdf"),
    fetchImpl: async () =>
      new Response("<html>not a PDF</html>", {
        headers: { "Content-Type": "application/pdf" },
      }),
  });

  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /valid PDF file/i);
});

test("accepts a complete response with a PDF signature", async () => {
  const response = await handlePdfProxyRequest({
    url: proxyUrl(),
    request: new Request("https://gazette.example/api/pdf"),
    fetchImpl: async () =>
      new Response("%PDF-1.7\nfixture", {
        headers: { "Content-Type": "application/pdf" },
      }),
  });

  assert.equal(response.status, 200);
  assert.equal(await response.text(), "%PDF-1.7\nfixture");
});

test("cancels a non-PDF upstream body", async () => {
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

test("cancels an upstream body on HTTP errors", async () => {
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

test("source fetch failures are typed without exposing upstream details", async () => {
  const response = handlePdfProxyRequest({
    url: proxyUrl(),
    request: new Request("https://gazette.example/api/pdf"),
    fetchImpl: async () => {
      throw new Error("private upstream host and credential detail");
    },
    onSourceFailure: () =>
      new GazettePdfSourceError("PDF_SOURCE_UNAVAILABLE"),
  });

  await assert.rejects(
    response,
    (error) =>
      error instanceof GazettePdfSourceError &&
      error.code === "PDF_SOURCE_UNAVAILABLE" &&
      !error.message.includes("private upstream host and credential detail"),
  );
});

test(
  "unexpected proxy runtime errors propagate instead of becoming source failures",
  async () => {
    const internalError = new Error("unexpected proxy runtime failure");
    await assert.rejects(
      handlePdfProxyRequest({
        url: proxyUrl(),
        request: new Request("https://gazette.example/api/pdf"),
        fetchImpl: async () => ({
          status: 200,
          body: null,
          headers: {
            get() {
              throw internalError;
            },
          },
        }),
        onSourceFailure: () =>
          new GazettePdfSourceError("PDF_SOURCE_UNAVAILABLE"),
      }),
      (error) => error === internalError,
    );
  },
);
