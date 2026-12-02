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
const security = {
  status: null,
  contentSecurityPolicy: null,
  checks: {},
  error: null,
};

try {
  const response = await fetch(baseUrl, {
    headers: { Accept: "text/html" },
    signal: AbortSignal.timeout(25000),
  });
  security.status = response.status;
  security.contentSecurityPolicy = response.headers.get(
    "content-security-policy",
  );
  const csp = security.contentSecurityPolicy ?? "";
  const scriptDirective = csp
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("script-src "));
  const directive = (name) =>
    csp
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${name} `)) ?? "";
  const hasDirectiveValue = (name, value) =>
    directive(name).split(/\s+/).slice(1).includes(value);

  security.checks.contentSecurityPolicyPresent = Boolean(csp);
  security.checks.defaultSourceRestricted = hasDirectiveValue(
    "default-src",
    "'self'",
  );
  security.checks.objectSourceDisabled = hasDirectiveValue(
    "object-src",
    "'none'",
  );
  security.checks.baseUriRestricted = hasDirectiveValue("base-uri", "'self'");
  security.checks.formActionRestricted = hasDirectiveValue(
    "form-action",
    "'self'",
  );
  security.checks.scriptPolicyRestrictsInline =
    Boolean(scriptDirective) &&
    !scriptDirective.includes("'unsafe-inline'") &&
    !scriptDirective.includes("'unsafe-eval'");
  security.checks.frameAncestorsDenied = hasDirectiveValue(
    "frame-ancestors",
    "'none'",
  );
  security.checks.nosniff =
    response.headers.get("x-content-type-options") === "nosniff";
  security.checks.referrerPolicy =
    response.headers.get("referrer-policy") ===
    "strict-origin-when-cross-origin";
  security.checks.frameOptionsDenied =
    response.headers.get("x-frame-options") === "DENY";
  security.checks.permissionsPolicy =
    response.headers.get("permissions-policy") ===
    "camera=(), microphone=(), geolocation=()";
  security.checks.crossOriginResourcePolicy =
    response.headers.get("cross-origin-resource-policy") === "same-origin";
  security.checks.hstsOnHttps =
    baseUrl.protocol !== "https:" ||
    Boolean(response.headers.get("strict-transport-security"));
  if (
    !response.ok ||
    Object.values(security.checks).some((passed) => !passed)
  ) {
    security.error = "One or more production security-header checks failed.";
  }
} catch (error) {
  security.error =
    error instanceof Error ? error.message : "Security-header check failed.";
}
let samplePdfUrl = "";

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
      if (testCase.name === "default listing") {
        samplePdfUrl =
          records.find((record) => typeof record.pdfUrl === "string")?.pdfUrl ??
          "";
      }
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

const pdfProxy = {
  status: null,
  contentType: null,
  byteCount: 0,
  pdfMagic: null,
  contentRange: null,
  contentRangeValid: false,
  error: null,
};

if (!samplePdfUrl) {
  pdfProxy.error = "The default listing did not contain a PDF URL to verify.";
} else {
  try {
    const pdfUrl = new URL("/api/pdf", baseUrl);
    pdfUrl.searchParams.set("url", samplePdfUrl);
    const response = await fetch(pdfUrl, {
      headers: { Range: "bytes=0-1023" },
      signal: AbortSignal.timeout(30000),
    });
    const bytes = new Uint8Array(await response.arrayBuffer());
    pdfProxy.status = response.status;
    pdfProxy.contentType = response.headers.get("content-type") ?? "";
    pdfProxy.byteCount = bytes.byteLength;
    pdfProxy.pdfMagic = String.fromCharCode(...bytes.slice(0, 5));
    pdfProxy.contentRange = response.headers.get("content-range");
    const rangeMatch = /^bytes (\d+)-(\d+)\/(\d+)$/i.exec(
      pdfProxy.contentRange ?? "",
    );
    if (rangeMatch) {
      const rangeStart = Number(rangeMatch[1]);
      const rangeEnd = Number(rangeMatch[2]);
      const totalBytes = Number(rangeMatch[3]);
      pdfProxy.contentRangeValid =
        rangeStart === 0 &&
        rangeEnd >= rangeStart &&
        rangeEnd < 1024 &&
        totalBytes > rangeEnd &&
        bytes.byteLength === rangeEnd - rangeStart + 1;
    }
    if (
      response.status !== 206 ||
      !pdfProxy.contentType.startsWith("application/pdf") ||
      pdfProxy.pdfMagic !== "%PDF-" ||
      !pdfProxy.contentRangeValid
    ) {
      pdfProxy.error =
        "The PDF proxy did not return a valid HTTP 206 PDF byte-range response.";
    }
  } catch (error) {
    pdfProxy.error =
      error instanceof Error ? error.message : "Unknown PDF proxy error";
  }
}

const completedAt = new Date().toISOString();
const failures = results.filter(
  (result) => result.status !== 200 || result.error,
);
const failureCount =
  failures.length + (pdfProxy.error ? 1 : 0) + (security.error ? 1 : 0);
const report = {
  service: "Gazette Desk live smoke test",
  baseUrl: baseUrl.origin,
  startedAt,
  completedAt,
  passed: results.length + 2 - failureCount,
  failed: failureCount,
  results,
  pdfProxy,
  security,
};

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, JSON.stringify(report, null, 2) + "\n");
console.log(`Report written to ${outputPath}`);

if (failures.length || pdfProxy.error || security.error) {
  process.exitCode = 1;
}
