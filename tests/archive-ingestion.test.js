// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { ingestGazettePage } from "../src/lib/archive-ingestion.js";

function record(number, pdf) {
  return {
    gazetteNumber: String(number),
    title: `Gazette notice ${number}`,
    department: "Excise Department",
    date: "27 Nov 2026",
    pdfUrl: pdf ?? `https://www.sikkim.gov.in/uploads/Gazette/${number}.pdf`,
  };
}

test("persists pages in order and advances the cursor", async () => {
  const order = [];
  const result = await ingestGazettePage([record(1), record(2)], {
    page: 3,
    hasNextPage: true,
    persistRecord: async (item) => order.push(item.gazetteNumber),
  });

  assert.deepEqual(order, ["1", "2"]);
  assert.equal(result.page, 3);
  assert.equal(result.nextPage, 4);
  assert.equal(result.recordsSeen, 2);
  assert.equal(result.recordsPersisted, 2);
  assert.equal(result.recordsFailed, 0);
  assert.deepEqual(
    result.results.map((item) => item.status),
    ["persisted", "persisted"],
  );
});

test("continues after invalid rows and failed writes", async () => {
  const result = await ingestGazettePage(
    [
      record(1),
      { ...record(2), pdfUrl: "https://attacker.example/unsafe.pdf" },
      record(3),
    ],
    {
      page: 1,
      hasNextPage: false,
      persistRecord: async (item) => {
        if (item.gazetteNumber === "3") {
          throw new Error("private database error");
        }
      },
    },
  );

  assert.equal(result.nextPage, null);
  assert.equal(result.recordsSeen, 3);
  assert.equal(result.recordsPersisted, 1);
  assert.equal(result.recordsFailed, 2);
  assert.deepEqual(
    result.results.map((item) => [item.status, item.stage]),
    [
      ["persisted", undefined],
      ["failed", "validation"],
      ["failed", "persistence"],
    ],
  );
  assert.equal(result.results[2].reason, "Gazette record could not be saved.");
  assert.equal(
    JSON.stringify(result).includes("private database error"),
    false,
  );
});

test("rejects invalid cursors and oversized pages", async () => {
  await assert.rejects(
    ingestGazettePage([record(1)], {
      page: 0,
      hasNextPage: false,
      persistRecord: async () => {},
    }),
    /options are invalid/,
  );
  await assert.rejects(
    ingestGazettePage([record(1)], {
      page: 1,
      hasNextPage: false,
    }),
    /options are invalid/,
  );
  await assert.rejects(
    ingestGazettePage(
      Array.from({ length: 11 }, (_, index) => record(index)),
      {
        page: 1,
        hasNextPage: false,
        persistRecord: async () => {},
      },
    ),
    /exceeds its record limit/,
  );
});

test("validates page limits and empty final pages", async () => {
  const empty = await ingestGazettePage([], {
    page: 8,
    hasNextPage: false,
    persistRecord: async () => {},
    maxRecords: 5,
  });

  assert.equal(empty.recordsSeen, 0);
  assert.equal(empty.nextPage, null);
  assert.equal(empty.recordsPersisted, 0);

  await assert.rejects(
    ingestGazettePage([], {
      page: 8,
      hasNextPage: false,
      persistRecord: async () => {},
      maxRecords: 11,
    }),
    /between 1 and 10/,
  );
});


test("reports whether an atomic upsert inserted or updated a Gazette row", async () => {
  const inserted = await ingestGazettePage([record(10)], {
    page: 1,
    hasNextPage: true,
    persistRecord: async () => ({ inserted: true }),
  });
  const updated = await ingestGazettePage([record(11)], {
    page: 2,
    hasNextPage: false,
    persistRecord: async () => ({ inserted: false }),
  });

  assert.equal(inserted.results[0].operation, "inserted");
  assert.equal(updated.results[0].operation, "updated");
});
