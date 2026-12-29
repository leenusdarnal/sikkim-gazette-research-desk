// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { compareGazetteMetadata } from "../src/lib/gazette-metadata.js";

test("uses the printed S.G.P.G. footer when a scanned Gazette omits masthead text", () => {
  const firstPageText =
    "GOVERNMENT OF SIKKIM LAND REVENUE AND DISASTER MANAGEMENT DEPARTMENT " +
    "NO:56/876/LR&DMD(S) Dated :-14.08.2008 CORRIGENDUM " +
    "Government Gazette No.323 dt:26.08.2007 is withdrawn. " +
    "S.G.P.G.-347/Gazette/150 Nos./Dt:-16.08.2008.";

  const result = compareGazetteMetadata(
    {
      gazetteNumber: "347",
      date: "22 Aug 2025",
      department: "Excise Department",
    },
    firstPageText,
  );

  assert.equal(result.status, "review");
  assert.equal(result.pdfGazetteNumber, "347");
  assert.equal(result.pdfDate, "16 Aug 2008");
  assert.equal(
    result.pdfDepartment,
    "LAND REVENUE AND DISASTER MANAGEMENT DEPARTMENT",
  );
  assert.ok(result.warnings.some((warning) => warning.includes("16 Aug 2008")));
  assert.ok(
    result.warnings.some((warning) =>
      warning.includes("Land Revenue and Disaster Management Department"),
    ),
  );
});

test("prefers the Gazette footer identifier over notification numbers in body text", () => {
  const result = compareGazetteMetadata(
    { gazetteNumber: "347", date: "22 Aug 2025" },
    "GOVERNMENT OF SIKKIM LAND REVENUE AND DISASTER MANAGEMENT DEPARTMENT " +
      "Government Gazette No.323 dated 26.08.2007. " +
      "S.G.P.G.-347/Gazette/150 Nos./Dt:-16.08.2008.",
  );

  assert.equal(result.pdfGazetteNumber, "347");
  assert.equal(result.pdfDate, "16 Aug 2008");
});

test("continues to compare a complete Gazette masthead and footer", () => {
  const result = compareGazetteMetadata(
    {
      gazetteNumber: "384",
      date: "27 Nov 2026",
      department: "Home Department",
    },
    "SIKKIM GOVERNMENT GAZETTE Gangtok Monday 10th August, 2026 No. 384 " +
      "GOVERNMENT OF SIKKIM HOME DEPARTMENT GANGTOK " +
      "S.G.P.G.-384/Com.15/Gazette/13 Nos./Dt:-10.08.2026.",
  );

  assert.equal(result.status, "review");
  assert.equal(result.pdfGazetteNumber, "384");
  assert.equal(result.pdfDate, "10 Aug 2026");
  assert.equal(result.pdfDepartment, "HOME DEPARTMENT");
  assert.ok(result.warnings.some((warning) => warning.includes("10 Aug 2026")));
});

test("does not infer metadata when neither a Gazette nor government heading is readable", () => {
  const result = compareGazetteMetadata(
    { gazetteNumber: "347", department: "Excise Department" },
    "This scan contains no selectable heading or printed Gazette footer.",
  );

  assert.equal(result.status, "not-compared");
  assert.equal(result.pdfGazetteNumber, null);
  assert.equal(result.pdfDate, null);
  assert.equal(result.pdfDepartment, null);
  assert.deepEqual(result.warnings, []);
});

test("normalizes leading zeroes in Gazette identifiers before comparison", () => {
  const result = compareGazetteMetadata(
    {
      gazetteNumber: "0384",
      date: "10 Aug 2026",
      department: "Home Department",
    },
    "SIKKIM GOVERNMENT GAZETTE Gangtok Monday 10th August, 2026 No. 384 " +
      "GOVERNMENT OF SIKKIM HOME DEPARTMENT GANGTOK " +
      "S.G.P.G.-384/Com.15/Gazette/13 Nos./Dt:-10.08.2026.",
  );

  assert.equal(result.pdfGazetteNumber, "384");
  assert.equal(result.status, "consistent");
  assert.deepEqual(result.warnings, []);
});

test("does not treat an absent or unreadable document identifier as a match", () => {
  const result = compareGazetteMetadata(
    { gazetteNumber: "384", department: "Home Department" },
    "SIKKIM GOVERNMENT GAZETTE Gangtok GOVERNMENT OF SIKKIM HOME DEPARTMENT.",
  );

  assert.equal(result.pdfGazetteNumber, null);
  assert.equal(result.status, "partial");
  assert.deepEqual(result.comparedFields, ["department"]);
  assert.deepEqual(result.unavailableFields, ["gazette number"]);
  assert.deepEqual(result.warnings, []);
});

test("does not claim full consistency when only the Gazette number is readable", () => {
  const result = compareGazetteMetadata(
    {
      gazetteNumber: "384",
      date: "10 Aug 2026",
      department: "Home Department",
    },
    "SIKKIM GOVERNMENT GAZETTE No. 384.",
  );

  assert.equal(result.status, "partial");
  assert.deepEqual(result.comparedFields, ["gazette number"]);
  assert.deepEqual(result.unavailableFields, ["date", "department"]);
  assert.deepEqual(result.warnings, []);
});

test("reports no comparison when listing fields have no readable PDF counterpart", () => {
  const result = compareGazetteMetadata(
    { gazetteNumber: "384", date: "10 Aug 2026" },
    "SIKKIM GOVERNMENT GAZETTE Gangtok.",
  );

  assert.equal(result.status, "not-compared");
  assert.deepEqual(result.comparedFields, []);
  assert.deepEqual(result.unavailableFields, ["gazette number", "date"]);
});
