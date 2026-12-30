// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const detail = await readFile(
  new URL("../src/routes/gazette/[id]/+page.svelte", import.meta.url),
  "utf8",
);

test(
  "Gazette detail lists only source PDFs additional to the primary PDF",
  () => {
    assert.ok(detail.includes("const additionalDocuments = $derived("));
    assert.ok(detail.includes("data.documents.filter("));
    assert.ok(
      detail.includes(
        "(document) => document.sourcePdfUrl !== data.record?.sourcePdfUrl",
      ),
    );
    assert.ok(detail.includes("{#if additionalDocuments.length === 0}"));
    assert.ok(
      detail.includes(
        "{#each additionalDocuments as document, documentIndex}",
      ),
    );
    assert.ok(
      detail.includes(
        "No additional source PDFs are linked to this Gazette record.",
      ),
    );
    assert.doesNotMatch(detail, /Same as primary PDF above/);
  },
);
