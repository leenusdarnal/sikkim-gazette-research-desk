import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

import { normalizeArchiveSearchInput } from "#lib/archive-search.js";
import { searchGazetteArchive } from "#lib/server/db/search-repository.js";

const NO_STORE = { "Cache-Control": "no-store" };

export const GET: RequestHandler = async ({ url }) => {
  const normalized = normalizeArchiveSearchInput(url.searchParams);
  if (!normalized.ok) {
    return json(
      { error: normalized.message },
      { status: normalized.status, headers: NO_STORE },
    );
  }

  try {
    const result = await searchGazetteArchive(normalized.value);
    return json(result, { headers: NO_STORE });
  } catch {
    return json(
      {
        error:
          "The indexed Gazette archive is not available. Database provisioning and migration may still be required.",
      },
      { status: 503, headers: NO_STORE },
    );
  }
};
