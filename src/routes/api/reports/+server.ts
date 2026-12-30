import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

import { validateReportPayload } from "#lib/report-validation.js";
import { getDatabase } from "#lib/server/db/index.js";
import { reportSubmissions } from "#lib/server/db/schema.js";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 8192;

export const POST: RequestHandler = async ({ request, url }) => {
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) {
    return json(
      { error: "Cross-origin submissions are not accepted." },
      { status: 403, headers: NO_STORE },
    );
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return json(
      { error: "Cross-origin submissions are not accepted." },
      { status: 403, headers: NO_STORE },
    );
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return json(
      { error: "Submit the report using the application form." },
      { status: 415, headers: NO_STORE },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_BODY_BYTES) {
    return json(
      { error: "The report is too large." },
      { status: 413, headers: NO_STORE },
    );
  }

  let payload: unknown;
  try {
    const body = await request.text();
    if (new TextEncoder().encode(body).byteLength > MAX_BODY_BYTES) {
      return json(
        { error: "The report is too large." },
        { status: 413, headers: NO_STORE },
      );
    }
    payload = JSON.parse(body);
  } catch {
    return json(
      { error: "The report must contain valid JSON." },
      { status: 400, headers: NO_STORE },
    );
  }

  const validated = validateReportPayload(payload);
  if (!validated.ok) {
    return json(
      { error: validated.message },
      { status: 400, headers: NO_STORE },
    );
  }
  if (validated.honeypot) {
    return json({ success: true }, { status: 202, headers: NO_STORE });
  }

  try {
    const [saved] = await getDatabase()
      .insert(reportSubmissions)
      .values({
        category: validated.value.category,
        description: validated.value.description,
        context: validated.value.context,
      })
      .returning({ id: reportSubmissions.id });

    return json(
      {
        success: true,
        reference: "GD-" + saved.id.slice(0, 8).toUpperCase(),
      },
      { status: 201, headers: NO_STORE },
    );
  } catch (cause) {
    console.error("[report-submission] Unable to save report", cause);
    return json(
      {
        error: "Reports are temporarily unavailable. Please try again later.",
      },
      { status: 503, headers: NO_STORE },
    );
  }
};
