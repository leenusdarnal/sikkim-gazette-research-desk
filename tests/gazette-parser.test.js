// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  normalizePortalDate,
  parseGazetteListing,
  safePdfUrl,
} from "../src/lib/gazette-parser.js";

const pageOne = await readFile(
  new URL("./fixtures/gazette-page-1.html", import.meta.url),
  "utf8",
);
const emptyPage = await readFile(
  new URL("./fixtures/gazette-empty.html", import.meta.url),
  "utf8",
);

test("parses the official six-column Gazette table and preserves source metadata", () => {
  const result = parseGazetteListing(pageOne);

  assert.equal(result.records.length, 1);
  assert.deepEqual(result.records[0], {
    gazetteNumber: "384",
    title:
      "The Water (Prevention and Control of Pollution) Amendment Act, 2024",
    classification: "State Acts/Ordinance",
    department: "Home Department",
    date: "27 Nov 2026",
    pdfUrl: "https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf",
    sourceUrl: "https://www.sikkim.gov.in/mygovernment/gazettes",
  });
  assert.equal(result.hasNextPage, false);
});

test("accepts both official Sikkim Gazette PDF hostnames and rejects lookalike hosts", () => {
  assert.equal(
    safePdfUrl("https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf"),
    "https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf",
  );
  assert.equal(
    safePdfUrl("https://www.sikkim.gov.in/uploads/Gazette/384_20261127.pdf"),
    "https://www.sikkim.gov.in/uploads/Gazette/384_20261127.pdf",
  );
  assert.equal(
    safePdfUrl("https://sikkim.gov.in.evil.example/uploads/Gazette/a.pdf"),
    null,
  );
  assert.equal(safePdfUrl("http://sikkim.gov.in/uploads/Gazette/a.pdf"), null);
  assert.equal(safePdfUrl("https://sikkim.gov.in/uploads/other/a.pdf"), null);
});

test("does not expose non-official PDF links from a Gazette row", () => {
  const html = pageOne.replace(
    "https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf",
    "https://evil.example/file.pdf",
  );
  const result = parseGazetteListing(html);
  assert.equal(
    result.records.some((record) => record.pdfUrl.includes("evil.example")),
    false,
  );
});

test(
  "accepts historic official Gazette PDF filenames with punctuation and spaces",
  () => {
    const urls = [
      "https://sikkim.gov.in/uploads/Gazette/1978_THE_SIKKIM_MINISTERS,_SPEAKER,_DEPUTY_SPEAKER.pdf",
      "https://sikkim.gov.in/uploads/Gazette/1977_THE_SIKKIM_CULTIVATORS_PROTECTION_(TEMPORARY_PROVISIONS)_ACT.pdf",
      "https://sikkim.gov.in/uploads/Gazette/The%20Sikkim%20Civil%20Courts%20Act%20(1978).pdf",
    ];

    for (const url of urls) {
      const parsed = new URL(url);
      assert.equal(safePdfUrl(url), parsed.origin + parsed.pathname);
    }
  },
);

test("normalizes ISO and portal dates without accepting impossible calendar dates", () => {
  assert.equal(normalizePortalDate("2026-11-27"), "27 Nov 2026");
  assert.equal(normalizePortalDate("27 Nov 2026"), "27 Nov 2026");
  assert.equal(normalizePortalDate("29 Feb 2024"), "29 Feb 2024");
  assert.equal(normalizePortalDate("30 Feb 2026"), null);
  assert.equal(normalizePortalDate("2026-02-30"), null);
  assert.equal(normalizePortalDate("27 Foo 2026"), null);
});

test("detects another page from a complete ten-record portal page", () => {
  const row =
    '<tr><th scope="row">100</th><td>Record title</td><td>General</td><td>Department</td><td>27 Nov 2026</td><td><a href="https://sikkim.gov.in/uploads/Gazette/100.pdf">PDF</a></td></tr>';
  const html = `<div id="DataGrid"><table><tbody>${row.repeat(10)}</tbody></table></div>`;
  assert.equal(parseGazetteListing(html).records.length, 10);
  assert.equal(parseGazetteListing(html).hasNextPage, true);
});

test("does not offer another page for a short or empty result set", () => {
  assert.equal(parseGazetteListing(emptyPage).hasNextPage, false);
  assert.equal(parseGazetteListing(pageOne).hasNextPage, false);
});

import { validateGazetteQuery } from "../src/lib/gazette-query.js";

test("normalizes valid search parameters before the portal request", () => {
  const params = new URLSearchParams({
    deptId: "77",
    ClassificationID: "11",
    SearchTerm: "  appointment   order ",
    SDate: "2026-11-27",
    PageNo: "3",
  });
  assert.deepEqual(validateGazetteQuery(params, ["0", "77"], ["0", "11"]), {
    ok: true,
    deptId: "77",
    classificationId: "11",
    searchTerm: "appointment order",
    date: "27 Nov 2026",
    page: 3,
  });
});

test("rejects unknown department and classification identifiers", () => {
  const unknownDepartment = validateGazetteQuery(
    new URLSearchParams({ deptId: "999" }),
    ["0", "77"],
    ["0", "11"],
  );
  assert.equal(unknownDepartment.ok, false);
  assert.equal(unknownDepartment.status, 400);

  const unknownClassification = validateGazetteQuery(
    new URLSearchParams({ ClassificationID: "999" }),
    ["0", "77"],
    ["0", "11"],
  );
  assert.equal(unknownClassification.ok, false);
  assert.equal(unknownClassification.status, 400);
});

test("rejects invalid, out-of-range, fractional and excessive page numbers", () => {
  for (const page of ["0", "-1", "1.5", "501", "1x", ""]) {
    const result = validateGazetteQuery(
      new URLSearchParams({ PageNo: page }),
      ["0"],
      ["0"],
    );
    assert.equal(result.ok, false, "PageNo=" + page);
  }
});

test(
  "allows the trusted ingestion worker to address the historical final page",
  () => {
    const params = new URLSearchParams({ PageNo: "1201" });

    assert.equal(
      validateGazetteQuery(params, ["0"], ["0"]).ok,
      false,
      "public search remains capped at page 500",
    );
    assert.deepEqual(
      validateGazetteQuery(params, ["0"], ["0"], 2000),
      {
        ok: true,
        deptId: "0",
        classificationId: "0",
        searchTerm: "",
        date: "",
        page: 1201,
      },
    );
  },
);

test("rejects oversized search terms and impossible dates", () => {
  const oversized = validateGazetteQuery(
    new URLSearchParams({ SearchTerm: "x".repeat(121) }),
    ["0"],
    ["0"],
  );
  assert.equal(oversized.ok, false);
  assert.equal(
    oversized.message,
    "Search term must be 120 characters or fewer.",
  );

  const invalidDate = validateGazetteQuery(
    new URLSearchParams({ SDate: "2026-02-30" }),
    ["0"],
    ["0"],
  );
  assert.equal(invalidDate.ok, false);
  assert.equal(invalidDate.message, "Enter a valid date such as 27 Nov 2026.");
});

test("defaults missing search parameters to the first unfiltered page", () => {
  assert.deepEqual(validateGazetteQuery(new URLSearchParams(), ["0"], ["0"]), {
    ok: true,
    deptId: "0",
    classificationId: "0",
    searchTerm: "",
    date: "",
    page: 1,
  });
});

import {
  readCappedPdfBody,
  validatePdfProxyRequest,
} from "../src/lib/pdf-proxy.js";

test("accepts official PDF URLs and valid single byte ranges", () => {
  const result = validatePdfProxyRequest(
    "https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf",
    "bytes=0-65535",
  );
  assert.deepEqual(result, {
    ok: true,
    pdfUrl: "https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf",
    range: "bytes=0-65535",
  });
  assert.equal(
    validatePdfProxyRequest(
      "https://www.sikkim.gov.in/uploads/Gazette/a.pdf",
      "bytes=-1024",
    ).ok,
    true,
  );
});

test("rejects external PDF hosts, multi-ranges and malformed byte ranges", () => {
  assert.equal(
    validatePdfProxyRequest("https://evil.example/file.pdf", null).ok,
    false,
  );
  for (const range of [
    "bytes=-",
    "bytes=1-2,4-5",
    "items=1-2",
    "bytes=abc-def",
  ]) {
    assert.equal(
      validatePdfProxyRequest(
        "https://sikkim.gov.in/uploads/Gazette/a.pdf",
        range,
      ).ok,
      false,
      range,
    );
  }
});

test("reads PDF bodies up to the configured byte limit", async () => {
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array([1, 2]));
      controller.enqueue(new Uint8Array([3, 4]));
      controller.close();
    },
  });
  const bytes = await readCappedPdfBody(stream, 4);
  assert.deepEqual([...bytes], [1, 2, 3, 4]);
});

test("cancels PDF bodies that exceed the configured byte limit", async () => {
  let cancelled = false;
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array([1, 2, 3]));
      controller.enqueue(new Uint8Array([4, 5, 6]));
    },
    cancel() {
      cancelled = true;
    },
  });
  const bytes = await readCappedPdfBody(stream, 5);
  assert.equal(bytes, null);
  assert.equal(cancelled, true);
});

test("rejects missing streams and invalid PDF byte limits", async () => {
  assert.equal(await readCappedPdfBody(null, 100), null);
  assert.equal(await readCappedPdfBody(new ReadableStream(), 0), null);
});

import { compareGazetteMetadata } from "../src/lib/gazette-metadata.js";

test("flags portal and PDF header date differences without changing source values", () => {
  const result = compareGazetteMetadata(
    { gazetteNumber: "384", date: "27 Nov 2026" },
    "SIKKIM GOVERNMENT GAZETTE Gangtok Monday 10 th August, 2026 No. 384 S.G.P.G. -384/Com.",
  );

  assert.equal(result.status, "review");
  assert.equal(result.pdfGazetteNumber, "384");
  assert.equal(result.pdfDate, "10 Aug 2026");
  assert.equal(result.warnings.length, 1);
  assert.match(result.warnings[0], /heading.*10 Aug 2026/);
  assert.match(result.warnings[0], /portal listing shows 27 Nov 2026/);
});

test("flags a Gazette number difference between portal and PDF header", () => {
  const result = compareGazetteMetadata(
    { gazetteNumber: "385", date: "10 Aug 2026" },
    "SIKKIM GOVERNMENT GAZETTE Gangtok Monday 10 th August, 2026 No. 384",
  );
  assert.equal(result.status, "review");
  assert.equal(result.pdfGazetteNumber, "384");
  assert.equal(result.warnings.length, 1);
  assert.match(result.warnings[0], /Gazette No. 384/);
});

test("does not infer consistency when a PDF header cannot be read", () => {
  const result = compareGazetteMetadata(
    { gazetteNumber: "384", date: "27 Nov 2026" },
    "This document has no readable Gazette heading.",
  );
  assert.equal(result.status, "not-compared");
  assert.deepEqual(result.warnings, []);
});

import { resolveOfficialPdfRedirect } from "../src/lib/pdf-proxy.js";

test("allows an official PDF redirect between the two approved Sikkim hosts", () => {
  assert.equal(
    resolveOfficialPdfRedirect(
      "https://sikkim.gov.in/uploads/Gazette/source.pdf",
      "https://www.sikkim.gov.in/uploads/Gazette/target.pdf",
    ),
    "https://www.sikkim.gov.in/uploads/Gazette/target.pdf",
  );
});

test("allows a relative redirect within the official Gazette upload path", () => {
  assert.equal(
    resolveOfficialPdfRedirect(
      "https://www.sikkim.gov.in/uploads/Gazette/source.pdf",
      "/uploads/Gazette/target.pdf",
    ),
    "https://www.sikkim.gov.in/uploads/Gazette/target.pdf",
  );
});

test("rejects external, non-HTTPS and non-Gazette redirect targets", () => {
  const source = "https://sikkim.gov.in/uploads/Gazette/source.pdf";
  assert.equal(
    resolveOfficialPdfRedirect(source, "https://evil.example/file.pdf"),
    null,
  );
  assert.equal(
    resolveOfficialPdfRedirect(
      source,
      "http://sikkim.gov.in/uploads/Gazette/file.pdf",
    ),
    null,
  );
  assert.equal(
    resolveOfficialPdfRedirect(
      source,
      "https://sikkim.gov.in/uploads/Other/file.pdf",
    ),
    null,
  );
  assert.equal(resolveOfficialPdfRedirect(source, null), null);
});

test("flags the observed Gazette No. 384 listing/PDF date discrepancy", () => {
  const result = compareGazetteMetadata(
    { gazetteNumber: "384", date: "27 Nov 2026" },
    "SIKKIM GOVERNMENT GAZETTE Gangtok Monday 10 th August, 2026 No. 384 S.G.P.G. -384/ Com. 15/Gazette /13 Nos./ Dt:- 10.08.2026 GOVERNMENT OF SIKKIM HOME DEPARTMENT GANGTOK No: 79/Home/2026 Dated: 07.08.2026",
  );

  assert.equal(result.status, "review");
  assert.equal(result.pdfGazetteNumber, "384");
  assert.equal(result.pdfDate, "10 Aug 2026");
  assert.match(result.warnings[0], /portal listing shows 27 Nov 2026/);
  assert.match(result.warnings[0], /heading.*10 Aug 2026/);
});

test("detects a wrong-department Gazette attachment", () => {
  const result = compareGazetteMetadata(
    {
      gazetteNumber: "347",
      date: "22 Aug 2025",
      department: "Excise Department",
    },
    "SIKKIM GOVERNMENT GAZETTE Gangtok Saturday 16th August, 2008 No. 347 GOVERNMENT OF SIKKIM LAND REVENUE AND DISASTER MANAGEMENT DEPARTMENT NO:56/876/LR&DMD(S) Dated:-14.08.2008 CORRIGENDUM",
  );

  assert.equal(result.status, "review");
  assert.equal(result.pdfGazetteNumber, "347");
  assert.equal(result.pdfDate, "16 Aug 2008");
  assert.equal(
    result.pdfDepartment,
    "LAND REVENUE AND DISASTER MANAGEMENT DEPARTMENT",
  );
  assert.ok(
    result.warnings.some((warning) => warning.includes("Excise Department")),
  );
  assert.ok(
    result.warnings.some((warning) =>
      warning.includes("Land Revenue and Disaster Management Department"),
    ),
  );
});

test("accepts matching Gazette department metadata", () => {
  const result = compareGazetteMetadata(
    { gazetteNumber: "120", department: "Excise Department" },
    "SIKKIM GOVERNMENT GAZETTE Gangtok Saturday 16th August, 2008 No. 120 GOVERNMENT OF SIKKIM EXCISE DEPARTMENT",
  );

  assert.equal(result.pdfDepartment, "EXCISE DEPARTMENT");
  assert.equal(result.status, "consistent");
  assert.deepEqual(result.warnings, []);
});

const excisePageOne = await readFile(
  new URL("./fixtures/gazette-excise-page-1.html", import.meta.url),
  "utf8",
);
const excisePageTwo = await readFile(
  new URL("./fixtures/gazette-excise-page-2.html", import.meta.url),
  "utf8",
);
const excisePageThree = await readFile(
  new URL("./fixtures/gazette-excise-page-3.html", import.meta.url),
  "utf8",
);
const excisePageTwenty = await readFile(
  new URL("./fixtures/gazette-excise-page-20.html", import.meta.url),
  "utf8",
);

test("parses the live Excise page-one fixture and retains the Gazette No. 347 row", () => {
  const result = parseGazetteListing(excisePageOne);

  assert.equal(result.records.length, 10);
  assert.equal(result.records[0].gazetteNumber, "347");
  assert.equal(result.records[0].department, "Excise Department");
  assert.equal(result.records[0].date, "22 Aug 2025");
  assert.equal(
    result.records[0].pdfUrl,
    "https://sikkim.gov.in/uploads/Gazette/347_20250922.pdf",
  );
  assert.equal(result.hasNextPage, true);
});

test("preserves repeated Gazette numbers as separate live portal rows", () => {
  const result = parseGazetteListing(excisePageTwo);
  const duplicates = result.records.filter(
    (record) => record.gazetteNumber === "455",
  );

  assert.equal(result.records.length, 10);
  assert.equal(duplicates.length, 2);
  assert.notEqual(duplicates[0].title, duplicates[1].title);
  assert.equal(duplicates[0].pdfUrl, duplicates[1].pdfUrl);
  assert.equal(result.hasNextPage, true);
});

test("parses the live Excise page-three fixture", () => {
  const result = parseGazetteListing(excisePageThree);

  assert.equal(result.records.length, 10);
  assert.equal(result.records[0].gazetteNumber, "472");
  assert.equal(result.records[0].department, "Excise Department");
  assert.equal(result.records.at(-1).gazetteNumber, "468");
  assert.equal(result.hasNextPage, true);
});

test("recognizes the live short final Excise page and stops pagination", () => {
  const result = parseGazetteListing(excisePageTwenty);

  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].gazetteNumber, "513");
  assert.equal(result.records[0].department, "Excise Department");
  assert.equal(result.hasNextPage, false);
});

import {
  findRepeatedPdfUrls,
  getKnownAttachmentIssue,
} from "../src/lib/gazette-integrity.js";

test("flags an exact PDF link reused by two Excise portal rows", () => {
  const result = parseGazetteListing(excisePageTwo);
  const repeated = findRepeatedPdfUrls(result.records);
  const reused = "https://sikkim.gov.in/uploads/Gazette/455_20240806.pdf";

  assert.equal(repeated.has(reused), true);
  assert.equal(
    result.records.filter((record) => record.pdfUrl === reused).length,
    2,
  );
});

test("does not treat a repeated Gazette number with different PDFs as a reused link", () => {
  const result = parseGazetteListing(excisePageThree);
  const repeated = findRepeatedPdfUrls(result.records);
  const number468 = result.records.filter(
    (record) => record.gazetteNumber === "468",
  );

  assert.equal(number468.length, 2);
  assert.notEqual(number468[0].pdfUrl, number468[1].pdfUrl);
  assert.equal(repeated.has(number468[0].pdfUrl), false);
  assert.equal(repeated.has(number468[1].pdfUrl), false);
});

test("returns no repeated links for unique or empty result sets", () => {
  assert.equal(findRepeatedPdfUrls([]).size, 0);
  assert.equal(
    findRepeatedPdfUrls([
      { pdfUrl: "https://sikkim.gov.in/uploads/Gazette/a.pdf" },
      { pdfUrl: "https://sikkim.gov.in/uploads/Gazette/b.pdf" },
    ]).size,
    0,
  );
});

const malformedRows = await readFile(
  new URL("./fixtures/gazette-malformed-rows.html", import.meta.url),
  "utf8",
);

test("skips malformed rows and unsafe PDF links while preserving a relative official link", () => {
  const result = parseGazetteListing(malformedRows);

  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].gazetteNumber, "899");
  assert.equal(
    result.records[0].pdfUrl,
    "https://www.sikkim.gov.in/uploads/Gazette/899.pdf",
  );
  assert.equal(result.records[0].department, "Excise Department");
  assert.equal(result.hasNextPage, false);
});

test("does not throw on missing or malformed Gazette table markup", () => {
  assert.deepEqual(
    parseGazetteListing(
      "<div id='DataGrid'><p>upstream markup changed</p></div>",
    ).records,
    [],
  );
  assert.deepEqual(
    parseGazetteListing("<html><body><div>no grid</div></body></html>").records,
    [],
  );
});

// Regression coverage for the portal row whose PDF points to another department.
test("quarantines the verified wrong-department Gazette 347 attachment by exact PDF URL", () => {
  const issue = getKnownAttachmentIssue({
    pdfUrl: "https://sikkim.gov.in/uploads/Gazette/347_20250922.pdf",
  });

  assert.equal(issue?.verified, true);
  assert.equal(issue?.listingDepartment, "Excise Department");
  assert.equal(
    issue?.pdfDepartment,
    "Land Revenue and Disaster Management Department",
  );
  assert.match(issue?.detail ?? "", /2008 land-registration-fee corrigendum/);
});

test("does not quarantine unrelated Gazette PDFs based on similar Gazette numbers", () => {
  assert.equal(
    getKnownAttachmentIssue({
      pdfUrl: "https://sikkim.gov.in/uploads/Gazette/347_other.pdf",
    }),
    null,
  );
});

test("rejects credentialed, nonstandard-port and encoded traversal PDF URLs", () => {
  assert.equal(
    safePdfUrl("https://researcher@sikkim.gov.in/uploads/Gazette/384.pdf"),
    null,
  );
  assert.equal(
    safePdfUrl("https://sikkim.gov.in:8443/uploads/Gazette/384.pdf"),
    null,
  );
  assert.equal(
    safePdfUrl("https://sikkim.gov.in/uploads/Gazette/%2e%2e%2fprivate.pdf"),
    null,
  );
  assert.equal(
    safePdfUrl("https://sikkim.gov.in/uploads/Gazette/%2Fprivate.pdf"),
    null,
  );
});

test("canonicalizes accepted PDF URLs without retaining query or fragment data", () => {
  assert.equal(
    safePdfUrl(
      "https://WWW.SIKKIM.GOV.IN/uploads/Gazette/384.pdf?download=1#page=2",
    ),
    "https://www.sikkim.gov.in/uploads/Gazette/384.pdf",
  );
});

test("rejects oversized byte-range headers before contacting the upstream host", () => {
  const result = validatePdfProxyRequest(
    "https://sikkim.gov.in/uploads/Gazette/384.pdf",
    "bytes=" + "1".repeat(130) + "-",
  );
  assert.equal(result.ok, false);
  assert.equal(result.status, 400);
});
