import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";

import { getArchiveGazetteById } from "#lib/server/db/search-repository.js";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ params }) => {
  if (!UUID_PATTERN.test(params.id)) {
    throw error(400, "Gazette identifier is invalid.");
  }

  try {
    const result = await getArchiveGazetteById(params.id);
    if (!result) {
      throw error(404, "Gazette record was not found in the indexed archive.");
    }
    return { ...result, archiveUnavailable: false, error: "" };
  } catch (cause) {
    if (
      cause &&
      typeof cause === "object" &&
      "status" in cause &&
      (cause.status === 400 || cause.status === 404)
    ) {
      throw cause;
    }

    return {
      record: null,
      pages: [],
      documents: [],
      relationships: [],
      archiveUnavailable: true,
      error:
        "The indexed archive is not connected yet. Database setup and migration are required before this record can be viewed.",
    };
  }
};
