// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import {
  canonicalizeGazettePdfUrl,
  createGazetteDocumentIdentity,
  hashGazettePdf,
  MAX_ARCHIVE_PDF_BYTES,
} from "../src/lib/server/document-identity.js";

test("canonicalizes only official HTTPS Gazette PDF URLs", () => {
  assert.equal(
    canonicalizeGazettePdfUrl(
      "https://www.sikkim.gov.in/uploads/Gazette/notice.pdf?download=1#page=2",
    ),
    "https://www.sikkim.gov.in/uploads/Gazette/notice.pdf",
  );
  assert.throws(
    () => canonicalizeGazettePdfUrl("https://attacker.example/notice.pdf"),
    /official allowlist/,
  );
  assert.throws(() => canonicalizeGazettePdfUrl(null), /must be text/);
});

test("hashes identical byte sequences to a stable SHA-256 identity", () => {
  const bytes = new TextEncoder().encode("gazette-pdf-fixture");
  assert.equal(
    hashGazettePdf(bytes),
    "72b173421a0898dee2950b4f875838780cf2cbff72520e3543d0d168468ea2b6",
  );
  assert.equal(hashGazettePdf(bytes.buffer), hashGazettePdf(bytes));
});

test("builds a document identity with canonical URL, hash and byte size", () => {
  const bytes = new TextEncoder().encode("gazette-pdf-fixture");
  assert.deepEqual(
    createGazetteDocumentIdentity(
      "https://sikkim.gov.in/uploads/Gazette/notice.pdf?download=1",
      bytes,
    ),
    {
      canonicalPdfUrl:
        "https://sikkim.gov.in/uploads/Gazette/notice.pdf",
      sha256:
        "72b173421a0898dee2950b4f875838780cf2cbff72520e3543d0d168468ea2b6",
      byteSize: bytes.byteLength,
    },
  );
});

test("rejects empty, unsupported and oversized PDF byte buffers", () => {
  assert.throws(() => hashGazettePdf(new Uint8Array()), /missing/);
  assert.throws(() => hashGazettePdf("not bytes"), /missing/);
  assert.throws(
    () => hashGazettePdf(new Uint8Array(MAX_ARCHIVE_PDF_BYTES + 1)),
    /hashing limit/,
  );
});
