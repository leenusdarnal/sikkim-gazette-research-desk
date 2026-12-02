import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = () =>
  json(
    {
      status: "ok",
      service: "Gazette Desk",
      source: "https://www.sikkim.gov.in/mygovernment/gazettes",
    },
    {
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
