// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { withSecurityHeaders } from "../src/lib/security-headers.js";

test(
  "applies browser security headers without changing body or response status",
  async () => {
  const response = new Response("Gazette Desk", {
    status: 201,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Custom-Header": "preserved",
    },
  });

  const secured = withSecurityHeaders(response);
  assert.equal(secured.status, 201);
  assert.equal(await secured.text(), "Gazette Desk");
  assert.equal(
    secured.headers.get("Content-Type"),
    "text/plain; charset=utf-8",
  );
  assert.equal(secured.headers.get("X-Custom-Header"), "preserved");
  assert.equal(secured.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(secured.headers.get("X-Frame-Options"), "DENY");
  assert.equal(
    secured.headers.get("Referrer-Policy"),
    "strict-origin-when-cross-origin",
  );
  assert.equal(
    secured.headers.get("Permissions-Policy"),
    "camera=(), microphone=(), geolocation=()",
  );
  assert.equal(
    secured.headers.get("Cross-Origin-Resource-Policy"),
    "same-origin",
  );
  assert.equal(secured.headers.get("Strict-Transport-Security"), null);
  },
);

test("adds HSTS only when the request is served over HTTPS", async () => {
  const httpsResponse = withSecurityHeaders(new Response("secure"), {
    secure: true,
  });
  const httpResponse = withSecurityHeaders(new Response("local"), {
    secure: false,
  });

  assert.equal(
    httpsResponse.headers.get("Strict-Transport-Security"),
    "max-age=31536000",
  );
  assert.equal(httpResponse.headers.get("Strict-Transport-Security"), null);
});
