// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { handlePdfProxyRequest } from "../src/lib/pdf-api.js";

test("cancels a followed redirect response body", async () => {
  let cancelled = false;
  let fetchCount = 0;
  const url = new URL("https://gazette.example/api/pdf");
  url.searchParams.set(
    "url",
    "https://www.sikkim.gov.in/uploads/Gazette/test.pdf",
  );

  const response = await handlePdfProxyRequest({
    url,
    request: new Request("https://gazette.example/api/pdf"),
    fetchImpl: async () => {
      fetchCount += 1;
      if (fetchCount === 1) {
        const body = new ReadableStream({
          cancel() {
            cancelled = true;
          },
        });
        return new Response(body, {
          status: 302,
          headers: {
            Location:
              "https://www.sikkim.gov.in/uploads/Gazette/redirected.pdf",
          },
        });
      }

      return new Response("%PDF-1.7", {
        headers: { "Content-Type": "application/pdf" },
      });
    },
  });

  assert.equal(response.status, 200);
  assert.equal(fetchCount, 2);
  assert.equal(cancelled, true);
});
