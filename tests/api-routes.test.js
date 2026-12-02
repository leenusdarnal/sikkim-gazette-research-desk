// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { handleGazetteListRequest } from "../src/lib/gazette-api.js";
import { handlePdfProxyRequest } from "../src/lib/pdf-api.js";

const fixture = await readFile(
  new URL("./fixtures/gazette-page-1.html", import.meta.url),
  "utf8",
);
const allowedDepartments = ["0", "26", "58"];
const allowedClassifications = ["0", "11", "12"];
const pdfUrl = "https://sikkim.gov.in/uploads/Gazette/sample.pdf";

function apiUrl(path, params = {}) {
  const url = new URL(path, "https://gazette-desk.test");
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return url;
}

function mockFetch(handler) {
  const calls = [];
  const fetchImpl = async (input, init = {}) => {
    calls.push({ url: String(input), init });
    return handler(String(input), init, calls.length);
  };
  return { fetchImpl, calls };
}

function trackedPortalResponse({
  status = 200,
  contentType = "text/html",
  contentLength,
} = {}) {
  let cancelled = false;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode("unusable response"));
    },
    cancel() {
      cancelled = true;
    },
  });
  const headers = { "Content-Type": contentType };
  if (contentLength) headers["Content-Length"] = contentLength;
  return {
    response: new Response(body, { status, headers }),
    wasCancelled: () => cancelled,
  };
}

test("Gazette API rejects invalid filters before making an upstream request", async () => {
  const mock = mockFetch(() => {
    throw new Error("fetch must not be called for invalid input");
  });
  const response = await handleGazetteListRequest({
    url: apiUrl("/api/gazettes", { deptId: "999" }),
    fetchImpl: mock.fetchImpl,
    allowedDepartments,
    allowedClassifications,
  });

  assert.equal(response.status, 400);
  assert.equal(mock.calls.length, 0);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.match((await response.json()).error, /Invalid department/);
});

test("Gazette API forwards normalized filters and returns parsed, traceable records", async () => {
  const mock = mockFetch((input, init) => {
    const upstreamUrl = new URL(input);
    assert.equal(upstreamUrl.origin, "https://www.sikkim.gov.in");
    assert.equal(upstreamUrl.pathname, "/mygovernment/gazettes");
    assert.equal(upstreamUrl.searchParams.get("deptId"), "26");
    assert.equal(upstreamUrl.searchParams.get("ClassificationID"), "11");
    assert.equal(upstreamUrl.searchParams.get("SDate"), "27 Nov 2026");
    assert.equal(upstreamUrl.searchParams.get("SearchTerm"), "liquor licence");
    assert.equal(upstreamUrl.searchParams.get("PageNo"), "2");
    assert.equal(init.credentials, "omit");
    assert.equal(init.redirect, "error");
    return new Response(fixture, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  });

  const response = await handleGazetteListRequest({
    url: apiUrl("/api/gazettes", {
      deptId: "26",
      ClassificationID: "11",
      SDate: "2026-11-27",
      SearchTerm: "  liquor   licence ",
      PageNo: "2",
    }),
    fetchImpl: mock.fetchImpl,
    allowedDepartments,
    allowedClassifications,
    now: () => new Date("2026-12-02T00:00:00.000Z"),
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.records.length, 1);
  assert.equal(
    body.records[0].pdfUrl,
    "https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf",
  );
  assert.equal(body.page, 2);
  assert.equal(body.source, "https://www.sikkim.gov.in/mygovernment/gazettes");
  assert.equal(body.fetchedAt, "2026-12-02T00:00:00.000Z");
  assert.match(body.note, /original Gazette PDF/);
  assert.equal(
    response.headers.get("cache-control"),
    "public, s-maxage=60, stale-while-revalidate=300",
  );
});

test("Gazette API handles empty listing results without fabricating records", async () => {
  const empty = await readFile(
    new URL("./fixtures/gazette-empty.html", import.meta.url),
    "utf8",
  );
  const mock = mockFetch(
    () => new Response(empty, { headers: { "Content-Type": "text/html" } }),
  );
  const response = await handleGazetteListRequest({
    url: apiUrl("/api/gazettes"),
    fetchImpl: mock.fetchImpl,
    allowedDepartments,
    allowedClassifications,
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body.records, []);
  assert.equal(body.hasNextPage, false);
});

test("Gazette API maps upstream HTTP and content-type failures to gateway errors", async () => {
  const httpMock = mockFetch(
    () => new Response("Unavailable", { status: 503 }),
  );
  const httpResponse = await handleGazetteListRequest({
    url: apiUrl("/api/gazettes"),
    fetchImpl: httpMock.fetchImpl,
    allowedDepartments,
    allowedClassifications,
  });
  assert.equal(httpResponse.status, 502);
  assert.match((await httpResponse.json()).error, /HTTP 503/);

  const typeMock = mockFetch(
    () =>
      new Response("not html", {
        headers: { "Content-Type": "application/json" },
      }),
  );
  const typeResponse = await handleGazetteListRequest({
    url: apiUrl("/api/gazettes"),
    fetchImpl: typeMock.fetchImpl,
    allowedDepartments,
    allowedClassifications,
  });
  assert.equal(typeResponse.status, 502);
  assert.match((await typeResponse.json()).error, /unexpected response format/);
});

test("Gazette API retries a transient server response after cancelling its body", async () => {
  const unavailable = trackedPortalResponse({ status: 503 });
  const mock = mockFetch((_input, _init, call) =>
    call === 1
      ? unavailable.response
      : new Response(fixture, {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
  );
  const response = await handleGazetteListRequest({
    url: apiUrl("/api/gazettes"),
    fetchImpl: mock.fetchImpl,
    allowedDepartments,
    allowedClassifications,
    sleepImpl: async () => {},
  });

  assert.equal(response.status, 200);
  assert.equal(mock.calls.length, 2);
  assert.equal(unavailable.wasCancelled(), true);
});

test("Gazette API retries a transient network failure once", async () => {
  const mock = mockFetch((_input, _init, call) => {
    if (call === 1) {
      throw new TypeError("temporary socket failure");
    }
    return new Response(fixture, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  });
  const response = await handleGazetteListRequest({
    url: apiUrl("/api/gazettes"),
    fetchImpl: mock.fetchImpl,
    allowedDepartments,
    allowedClassifications,
    sleepImpl: async () => {},
  });

  assert.equal(response.status, 200);
  assert.equal(mock.calls.length, 2);
});

test("Gazette API rejects oversized upstream responses", async () => {
  const largeMock = mockFetch(
    () =>
      new Response("too large", {
        headers: {
          "Content-Type": "text/html",
          "Content-Length": "3000001",
        },
      }),
  );
  const response = await handleGazetteListRequest({
    url: apiUrl("/api/gazettes"),
    fetchImpl: largeMock.fetchImpl,
    allowedDepartments,
    allowedClassifications,
  });
  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /unexpectedly large/);
});

test("Gazette API cancels rejected upstream response bodies", async () => {
  const cases = [
    { status: 503 },
    { contentType: "application/json" },
    { contentLength: "3000001" },
  ];

  for (const options of cases) {
    const upstream = trackedPortalResponse(options);
    const response = await handleGazetteListRequest({
      url: apiUrl("/api/gazettes"),
      fetchImpl: async () => upstream.response,
      allowedDepartments,
      allowedClassifications,
    });

    assert.equal(response.status, 502);
    assert.equal(upstream.wasCancelled(), true);
  }
});

test("Gazette API reports timeout and connection errors safely", async () => {
  const timeoutMock = mockFetch(() => {
    const error = new Error("deadline");
    error.name = "TimeoutError";
    throw error;
  });
  const timeoutResponse = await handleGazetteListRequest({
    url: apiUrl("/api/gazettes"),
    fetchImpl: timeoutMock.fetchImpl,
    allowedDepartments,
    allowedClassifications,
  });
  assert.equal(timeoutResponse.status, 502);
  assert.match((await timeoutResponse.json()).error, /too long/);

  const networkMock = mockFetch(() => {
    throw new TypeError("socket details should not be exposed");
  });
  const networkResponse = await handleGazetteListRequest({
    url: apiUrl("/api/gazettes"),
    fetchImpl: networkMock.fetchImpl,
    allowedDepartments,
    allowedClassifications,
  });
  assert.equal(networkResponse.status, 502);
  assert.equal(
    (await networkResponse.json()).error,
    "Could not connect to the official Gazette portal.",
  );
});

test("PDF API rejects non-official targets before network access", async () => {
  const mock = mockFetch(() => {
    throw new Error("fetch must not be called for an external PDF");
  });
  const response = await handlePdfProxyRequest({
    url: apiUrl("/api/pdf", { url: "https://evil.example/file.pdf" }),
    request: new Request("https://gazette-desk.test/api/pdf"),
    fetchImpl: mock.fetchImpl,
  });

  assert.equal(response.status, 400);
  assert.equal(mock.calls.length, 0);
  assert.match((await response.json()).error, /Only official Sikkim Gazette/);
});

test("PDF API forwards byte ranges and preserves partial response metadata", async () => {
  const mock = mockFetch((_input, init) => {
    assert.equal(new Headers(init.headers).get("range"), "bytes=0-3");
    return new Response(new Uint8Array([37, 80, 68, 70]), {
      status: 206,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Range": "bytes 0-3/10",
        "Content-Length": "4",
        ETag: '"fixture"',
      },
    });
  });

  const response = await handlePdfProxyRequest({
    url: apiUrl("/api/pdf", { url: pdfUrl }),
    request: new Request("https://gazette-desk.test/api/pdf", {
      headers: { Range: "bytes=0-3" },
    }),
    fetchImpl: mock.fetchImpl,
  });

  assert.equal(response.status, 206);
  assert.equal(response.headers.get("content-type"), "application/pdf");
  assert.equal(response.headers.get("content-range"), "bytes 0-3/10");
  assert.equal(response.headers.get("etag"), '"fixture"');
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(
    [...new Uint8Array(await response.arrayBuffer())],
    [37, 80, 68, 70],
  );
});

test("PDF API permits only bounded redirects that remain in the Gazette allowlist", async () => {
  const mock = mockFetch((_input, _init, call) => {
    if (call === 1) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: "https://www.sikkim.gov.in/uploads/Gazette/final.pdf",
        },
      });
    }
    return new Response(new Uint8Array([37, 80, 68, 70]), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": "4",
      },
    });
  });

  const response = await handlePdfProxyRequest({
    url: apiUrl("/api/pdf", { url: pdfUrl }),
    request: new Request("https://gazette-desk.test/api/pdf"),
    fetchImpl: mock.fetchImpl,
  });
  assert.equal(response.status, 200);
  assert.equal(mock.calls.length, 2);
  assert.match(response.headers.get("content-disposition"), /final\.pdf/);
});

test("PDF API rejects external redirect targets and redirect loops", async () => {
  const external = mockFetch(
    () =>
      new Response(null, {
        status: 302,
        headers: { Location: "https://evil.example/file.pdf" },
      }),
  );
  const externalResponse = await handlePdfProxyRequest({
    url: apiUrl("/api/pdf", { url: pdfUrl }),
    request: new Request("https://gazette-desk.test/api/pdf"),
    fetchImpl: external.fetchImpl,
  });
  assert.equal(externalResponse.status, 502);
  assert.equal(external.calls.length, 1);

  const looping = mockFetch(
    () =>
      new Response(null, {
        status: 302,
        headers: { Location: "/uploads/Gazette/another.pdf" },
      }),
  );
  const loopResponse = await handlePdfProxyRequest({
    url: apiUrl("/api/pdf", { url: pdfUrl }),
    request: new Request("https://gazette-desk.test/api/pdf"),
    fetchImpl: looping.fetchImpl,
  });
  assert.equal(loopResponse.status, 502);
  assert.equal(looping.calls.length, 3);
});

test("PDF API rejects non-PDF and oversized upstream responses", async () => {
  const typeMock = mockFetch(
    () =>
      new Response("not a PDF", {
        headers: { "Content-Type": "text/html" },
      }),
  );
  const typeResponse = await handlePdfProxyRequest({
    url: apiUrl("/api/pdf", { url: pdfUrl }),
    request: new Request("https://gazette-desk.test/api/pdf"),
    fetchImpl: typeMock.fetchImpl,
  });
  assert.equal(typeResponse.status, 502);

  const sizeMock = mockFetch(
    () =>
      new Response(null, {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Length": String(25 * 1024 * 1024 + 1),
        },
      }),
  );
  const sizeResponse = await handlePdfProxyRequest({
    url: apiUrl("/api/pdf", { url: pdfUrl }),
    request: new Request("https://gazette-desk.test/api/pdf"),
    fetchImpl: sizeMock.fetchImpl,
  });
  assert.equal(sizeResponse.status, 413);
});

test("PDF API contains timeout and network errors without exposing details", async () => {
  const timeoutMock = mockFetch(() => {
    const error = new Error("deadline");
    error.name = "TimeoutError";
    throw error;
  });
  const timeoutResponse = await handlePdfProxyRequest({
    url: apiUrl("/api/pdf", { url: pdfUrl }),
    request: new Request("https://gazette-desk.test/api/pdf"),
    fetchImpl: timeoutMock.fetchImpl,
  });
  assert.equal(timeoutResponse.status, 502);
  assert.match((await timeoutResponse.json()).error, /too long/);

  const networkMock = mockFetch(() => {
    throw new TypeError("internal network detail");
  });
  const networkResponse = await handlePdfProxyRequest({
    url: apiUrl("/api/pdf", { url: pdfUrl }),
    request: new Request("https://gazette-desk.test/api/pdf"),
    fetchImpl: networkMock.fetchImpl,
  });
  assert.equal(networkResponse.status, 502);
  assert.equal(
    (await networkResponse.json()).error,
    "Could not connect to the official Gazette PDF server.",
  );
});
