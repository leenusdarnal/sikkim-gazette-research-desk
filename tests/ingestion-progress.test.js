import assert from "node:assert/strict";
import test from "node:test";

import { ingestGazettePage } from "../src/lib/archive-ingestion.js";
import { getIngestionPageProgress } from "../src/lib/ingestion-progress.js";

test("retries the same page after persistence failures", () => {
  assert.deepEqual(
    getIngestionPageProgress({
      page: 4,
      nextPage: 5,
      results: [
        { status: "persisted" },
        { status: "failed", stage: "persistence" },
      ],
    }),
    { status: "queued", cursorPage: 4, finished: false },
  );
});

test("keeps the lease running while a batch has another page to process", () => {
  assert.deepEqual(
    getIngestionPageProgress(
      {
        page: 4,
        nextPage: 5,
        results: [{ status: "persisted" }],
      },
      { keepRunning: true },
    ),
    { status: "running", cursorPage: 5, finished: false },
  );
});

test("persistence failures release the lease and retry the same page", () => {
  assert.deepEqual(
    getIngestionPageProgress(
      {
        page: 4,
        nextPage: 5,
        results: [{ status: "failed", stage: "persistence" }],
      },
      { keepRunning: true },
    ),
    { status: "queued", cursorPage: 4, finished: false },
  );
});

test("advances past permanent validation failures", () => {
  assert.deepEqual(
    getIngestionPageProgress({
      page: 4,
      nextPage: 5,
      results: [{ status: "failed", stage: "validation" }],
    }),
    { status: "queued", cursorPage: 5, finished: false },
  );
});

test("marks a final page partial when validation failures remain", () => {
  assert.deepEqual(
    getIngestionPageProgress({
      page: 4,
      nextPage: null,
      results: [{ status: "failed", stage: "validation" }],
    }),
    { status: "partial", cursorPage: 4, finished: true },
  );
});

test("completes a successful final page", () => {
  assert.deepEqual(
    getIngestionPageProgress({
      page: 4,
      nextPage: null,
      results: [{ status: "persisted" }],
    }),
    { status: "completed", cursorPage: 4, finished: true },
  );
});

test("marks a final page partial when an earlier page had permanent failures", () => {
  assert.deepEqual(
    getIngestionPageProgress(
      {
        page: 9,
        nextPage: null,
        results: [{ status: "persisted" }],
      },
      { priorPermanentFailures: true },
    ),
    { status: "partial", cursorPage: 9, finished: true },
  );
});


test("stores page 335 as the next cursor after processing a full historical page 334", async () => {
  const records = Array.from({ length: 10 }, (_, index) => ({
    gazetteNumber: String(index + 1),
    title: `Historical Gazette entry ${index + 1}`,
    classification: "General",
    department: "Home Department",
    date: "5 Mar 2020",
    pdfUrl: `https://www.sikkim.gov.in/uploads/Gazette/${index + 1}.pdf`,
  }));

  const pageResult = await ingestGazettePage(records, {
    page: 334,
    hasNextPage: true,
    persistRecord: async () => ({ inserted: true }),
  });
  const progress = getIngestionPageProgress(pageResult);

  assert.equal(pageResult.nextPage, 335);
  assert.deepEqual(progress, {
    status: "queued",
    cursorPage: 335,
    finished: false,
  });
});
