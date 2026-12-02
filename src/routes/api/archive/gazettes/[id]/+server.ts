import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

import { getArchiveGazetteById } from "#lib/server/db/search-repository.js";

const NO_STORE = { "Cache-Control": "no-store" };
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const GET: RequestHandler = async ({ params }) => {
  if (!UUID_PATTERN.test(params.id)) {
    return json(
      { error: "Gazette identifier is invalid." },
      { status: 400, headers: NO_STORE },
    );
  }

  try {
    const result = await getArchiveGazetteById(params.id);
    if (!result) {
      return json(
        { error: "Gazette record was not found in the indexed archive." },
        { status: 404, headers: NO_STORE },
      );
    }
    return json(result, { headers: NO_STORE });
  } catch {
    return json(
      { error: "The indexed Gazette archive is not available yet." },
      { status: 503, headers: NO_STORE },
    );
  }
};
