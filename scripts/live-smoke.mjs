#!/usr/bin/env node
// @ts-nocheck
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import process from "node:process";

const DEFAULT_BASE_URL = "https://gazette-desk.vercel.app";
const baseUrl = new URL(process.env.GAZETTE_DESK_BASE_URL ?? DEFAULT_BASE_URL);
const outputPath = resolve(
  process.env.GAZETTE_SMOKE_REPORT ?? "artifacts/live-smoke-report.json",
);
const cases = [
  { name: "default listing", params: {} },
  { name: "Excise Department filter", params: { deptId: "26" } },
  { name: "State Acts classification", params: { ClassificationID: "11" } },
  { name: "second listing page", params: { PageNo: "2" } },
  {
    name: "combined search filters",
    params: {
      deptId: "26",
      ClassificationID: "11",
      SearchTerm: "notification",
    },
  },
];

const startedAt = new Date().toISOString();
const results = [];

for (const testCase of cases) {
  const url = new URL("/api/gazettes", baseUrl);
  for (const [key, value] of Object.entries(testCase.params)) {
    url.searchParams.set(key, value);
  }

  const result = {
    name: testCase.name,
    requestUrl: url.toString(),
    status: null,
    durationMs: null,
    recordCount: 0,
    safePdfCount: 0,
    hasNextPage: null,
    source: null,
    error: null,
  };
  const start = performance.now();

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(25000),
    });
    result.status = response.status;
    if (!response.ok) {
      result.error = (await response.text()).slice(0, 500);
    } else {
      const payload = await response.json();
      const records = Array.isArray(payload.records) ? payload.records : [];
      result.recordCount = records.length;
      result.safePdfCount = records.filter((record) => {
        try {
          const pdf = new URL(record.pdfUrl);
          return (
            pdf.protocol === "https:" &&
            ["sikkim.gov.in", "www.sikkim.gov.in"].includes(pdf.hostname) &&
            /^\/uploads\/Gazette\/[A-Za-z0-9._-]+\.pdf$/i.test(pdf.pathname)
          );
        } catch {
          return false;
        }
      }).length;
      result.hasNextPage = Boolean(payload.hasNextPage);
      result.source = payload.source ?? null;
      if (result.recordCount !== result.safePdfCount) {
        result.error =
          "One or more records returned an unsafe or malformed PDF link.";
      }
    }
  } catch (error) {
    result.error =
      error instanceof Error ? error.message : "Unknown request error";
  }

  result.durationMs = Math.round(performance.now() - start);
  results.push(result);
  console.log(
    `[${result.error ? "FAIL" : "OK"}] ${result.name}: HTTP ${result.status ?? "n/a"}, ${result.recordCount} records, ${result.durationMs} ms`,
  );
}

const completedAt = new Date().toISOString();
const failures = results.filter(
  (result) => result.status !== 200 || result.error,
);
const report = {
  service: "Gazette Desk live smoke test",
  baseUrl: baseUrl.origin,
  startedAt,
  completedAt,
  passed: results.length - failures.length,
  failed: failures.length,
  results,
};

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, JSON.stringify(report, null, 2) + "\n");
console.log(`Report written to ${outputPath}`);

if (failures.length) {
  process.exitCode = 1;
}
