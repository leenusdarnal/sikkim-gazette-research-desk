// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { parseGazetteListing } from "../src/lib/gazette-parser.js";

const homePage = await readFile(
  new URL("./fixtures/gazette-home-page-1.html", import.meta.url),
  "utf8",
);
const stateActsPage = await readFile(
  new URL("./fixtures/gazette-state-acts-page-1.html", import.meta.url),
  "utf8",
);
const noRecords = await readFile(
  new URL("./fixtures/gazette-no-records.html", import.meta.url),
  "utf8",
);

test("parses real Home Department portal rows", () => {
  const result = parseGazetteListing(homePage);

  assert.equal(result.records.length, 10);
  assert.equal(result.records[0].gazetteNumber, "384");
  assert.equal(result.records[0].department, "Home Department");
  assert.equal(result.records[0].classification, "State Acts/Ordinance");
  assert.equal(result.records[0].date, "27 Nov 2026");
  assert.equal(
    result.records[0].pdfUrl,
    "https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf",
  );
  assert.equal(result.hasNextPage, true);
});

test("parses mixed-department records from the State Acts classification", () => {
  const result = parseGazetteListing(stateActsPage);

  assert.equal(result.records.length, 10);
  assert.equal(result.records[0].gazetteNumber, "384");
  assert.equal(result.records[0].classification, "State Acts/Ordinance");
  assert.ok(
    result.records.some(
      (record) => record.department === "Health & Family Welfare Department",
    ),
  );
  assert.ok(
    result.records.every(
      (record) => record.classification === "State Acts/Ordinance",
    ),
  );
  assert.equal(result.hasNextPage, true);
});

test("handles the official portal's no-record response without fabricating a result", () => {
  const result = parseGazetteListing(noRecords);

  assert.deepEqual(result.records, []);
  assert.equal(result.hasNextPage, false);
});

const dateFilteredHome = await readFile(
  new URL("./fixtures/gazette-date-filtered-home.html", import.meta.url),
  "utf8",
);

test("parses the live date-filtered Home Department Gazette result", () => {
  const result = parseGazetteListing(dateFilteredHome);

  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].gazetteNumber, "384");
  assert.equal(result.records[0].date, "27 Nov 2026");
  assert.equal(result.records[0].department, "Home Department");
  assert.equal(result.records[0].classification, "State Acts/Ordinance");
  assert.equal(
    result.records[0].pdfUrl,
    "https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf",
  );
  assert.equal(result.hasNextPage, false);
});
