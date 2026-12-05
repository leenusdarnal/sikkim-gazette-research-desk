import type { PageServerLoad } from "./$types";

import { normalizeArchiveSearchInput } from "#lib/archive-search.js";
import { searchGazetteArchive } from "#lib/server/db/search-repository.js";

export const load: PageServerLoad = async ({ url }) => {
  const normalized = normalizeArchiveSearchInput(url.searchParams);
  if (!normalized.ok) {
    return {
      search: {
        query: "",
        department: "",
        classification: "",
        dateFrom: "",
        dateTo: "",
        page: 1,
        pageSize: 20,
        sort: "newest",
      },
      results: [],
      totalCount: 0,
      page: 1,
      pageSize: 20,
      archiveUnavailable: false,
      searchMode: "unavailable" as const,
      error: normalized.message,
    };
  }

  try {
    const result = await searchGazetteArchive(normalized.value);
    return {
      search: normalized.value,
      ...result,
      archiveUnavailable: false,
      error: "",
    };
  } catch (cause) {
    // Keep the page message safe for visitors while preserving the actual
    // query failure in Vercel runtime logs for diagnosis.
    console.error("[archive-search] Page load failed", cause);
    return {
      search: normalized.value,
      results: [],
      totalCount: 0,
      page: normalized.value.page,
      pageSize: normalized.value.pageSize,
      archiveUnavailable: true,
      searchMode: "unavailable" as const,
      error:
        "The indexed archive could not complete this search. Please retry; live Gazette portal search remains available from the home page.",
    };
  }
};
