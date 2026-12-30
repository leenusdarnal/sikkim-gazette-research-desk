export const REPORT_CATEGORIES = [
  "pdf-loading", "pdf-rendering", "pdf-reader", "metadata",
  "search", "filters", "interface", "performance", "other",
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number];
export type ReportContext = {
  path: string;
  gazetteNumber?: string;
  pdfPage?: number;
  zoom?: number;
  viewportWidth?: number;
  viewportHeight?: number;
};
export type ValidReport = { category: ReportCategory; description: string; context: ReportContext };

function boundedString(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== "string") return undefined;
  return value.slice(0, maxLength);
}

export function validateReportPayload(value: unknown):
  | { ok: true; value: ValidReport; honeypot: boolean }
  | { ok: false; message: string } {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, message: "Invalid report submission." };
  }
  const payload = value as Record<string, unknown>;
  if (typeof payload.website === "string" && payload.website.trim()) {
    return { ok: true, honeypot: true, value: { category: "other", description: "Automated submission rejected.", context: { path: "/" } } };
  }
  if (typeof payload.category !== "string" || !REPORT_CATEGORIES.includes(payload.category as ReportCategory)) {
    return { ok: false, message: "Select a valid problem category." };
  }
  if (typeof payload.description !== "string") {
    return { ok: false, message: "Describe the problem before submitting." };
  }
  const description = payload.description.trim();
  if (description.length < 10 || description.length > 4000) {
    return { ok: false, message: "The description must be between 10 and 4,000 characters." };
  }
  const rawContext = payload.context && typeof payload.context === "object" && !Array.isArray(payload.context)
    ? payload.context as Record<string, unknown> : {};
  const rawPath = boundedString(rawContext.path, 180) ?? "/";
  const path = rawPath.startsWith("/") && !rawPath.startsWith("//") ? rawPath.split(/[?#]/, 1)[0] : "/";
  const context: ReportContext = { path: path || "/" };
  const gazetteNumber = boundedString(rawContext.gazetteNumber, 40);
  if (gazetteNumber) context.gazetteNumber = gazetteNumber;
  for (const key of ["pdfPage", "viewportWidth", "viewportHeight"] as const) {
    const candidate = rawContext[key];
    if (Number.isInteger(candidate) && Number(candidate) > 0) context[key] = Math.min(Number(candidate), 10000);
  }
  if (typeof rawContext.zoom === "number" && Number.isFinite(rawContext.zoom)) {
    context.zoom = Math.round(Math.max(0.1, Math.min(rawContext.zoom, 5)) * 100) / 100;
  }
  return { ok: true, honeypot: false, value: { category: payload.category as ReportCategory, description, context } };
}
