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
  } catch {
    return {
      search: normalized.value,
      results: [],
      totalCount: 0,
      page: normalized.value.page,
      pageSize: normalized.value.pageSize,
      archiveUnavailable: true,
      error:
        "The indexed archive is not connected yet. Database setup and migration are required before archived records can be searched.",
    };
  }
};
