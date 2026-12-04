// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { uniqueArchiveSourceDocuments } from "../src/lib/server/db/archive-source-documents.js";

const source = (documentId, relationshipType, sourcePdfUrl = documentId) => ({
  documentId,
  relationshipType,
  sourcePdfUrl,
  evidenceNote: relationshipType + " evidence",
});

test("keeps one entry per PDF and prefers its primary relationship", () => {
  const documents = [
    source("doc-b", "related"),
    source("doc-a", "corrigendum"),
    source("doc-a", "primary_pdf"),
    source("doc-a", "amendment"),
  ];

  assert.deepEqual(
    uniqueArchiveSourceDocuments(documents).map((document) => [
      document.documentId,
      document.relationshipType,
      document.evidenceNote,
    ]),
    [
      ["doc-a", "primary_pdf", "primary_pdf evidence"],
      ["doc-b", "related", "related evidence"],
    ],
  );
});

test("selects a stable secondary relationship regardless of input order", () => {
  const documents = [
    source("doc-a", "related", "https://example.gov/a.pdf"),
    source("doc-a", "corrigendum", "https://example.gov/a.pdf"),
    source("doc-a", "attachment", "https://example.gov/a.pdf"),
  ];

  const forward = uniqueArchiveSourceDocuments(documents);
  const reverse = uniqueArchiveSourceDocuments([...documents].reverse());

  assert.deepEqual(forward, reverse);
  assert.equal(forward.length, 1);
  assert.equal(forward[0].relationshipType, "attachment");
});
