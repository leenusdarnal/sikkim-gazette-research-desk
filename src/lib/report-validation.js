export const REPORT_CATEGORIES = Object.freeze([
  "pdf-loading",
  "pdf-rendering",
  "pdf-reader",
  "metadata",
  "search",
  "filters",
  "interface",
  "performance",
  "other",
]);

/** @param {unknown} value @param {number} maxLength @returns {string | undefined} */
function boundedString(value, maxLength) {
  if (typeof value !== "string") return undefined;
  return value.slice(0, maxLength);
}

/** @param {unknown} value
 * @returns {{ ok: false, message: string } | { ok: true, honeypot: boolean, value: { category: string, description: string, context: Record<string, unknown> & { path: string } } }}
 */
export function validateReportPayload(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, message: "Invalid report submission." };
  }

  const payload = /** @type {Record<string, unknown>} */ (value);
  if (typeof payload.website === "string" && payload.website.trim()) {
    return {
      ok: true,
      honeypot: true,
      value: {
        category: "other",
        description: "Automated submission rejected.",
        context: { path: "/" },
      },
    };
  }

  if (
    typeof payload.category !== "string" ||
    !REPORT_CATEGORIES.includes(payload.category)
  ) {
    return { ok: false, message: "Select a valid problem category." };
  }
  if (typeof payload.description !== "string") {
    return { ok: false, message: "Describe the problem before submitting." };
  }

  const description = payload.description.trim();
  if (description.length < 10 || description.length > 4000) {
    return {
      ok: false,
      message: "The description must be between 10 and 4,000 characters.",
    };
  }

  /** @type {Record<string, unknown>} */
  const rawContext =
    payload.context &&
    typeof payload.context === "object" &&
    !Array.isArray(payload.context)
      ? /** @type {Record<string, unknown>} */ (payload.context)
      : {};
  const rawPath = boundedString(rawContext.path, 180) ?? "/";
  const path =
    rawPath.startsWith("/") && !rawPath.startsWith("//")
      ? rawPath.split(/[?#]/, 1)[0]
      : "/";
  /** @type {Record<string, unknown> & { path: string }} */
  const context = { path: path || "/" };

  const gazetteNumber = boundedString(rawContext.gazetteNumber, 40);
  if (gazetteNumber) context.gazetteNumber = gazetteNumber;

  for (const key of ["pdfPage", "viewportWidth", "viewportHeight"]) {
    const candidate = rawContext[key];
    if (Number.isInteger(candidate) && Number(candidate) > 0) {
      context[key] = Math.min(Number(candidate), 10000);
    }
  }

  if (typeof rawContext.zoom === "number" && Number.isFinite(rawContext.zoom)) {
    context.zoom =
      Math.round(Math.max(0.1, Math.min(rawContext.zoom, 5)) * 100) / 100;
  }

  return {
    ok: true,
    honeypot: false,
    value: { category: payload.category, description, context },
  };
}
