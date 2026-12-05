import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  ilike,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import { uniqueArchiveSourceDocuments } from "./archive-source-documents.js";
import { getDatabase } from "./index.js";
import {
  gazettePages,
  gazetteRecordDocuments,
  gazetteRecords,
  gazetteRelations,
  sourceDocuments,
} from "./schema.js";

export type ArchiveSearchInput = {
  query: string;
  department: string;
  classification: string;
  dateFrom: string;
  dateTo: string;
  page: number;
  pageSize: number;
  sort: string;
};

const HEADLINE_OPTIONS =
  "StartSel=" +
  String.fromCharCode(0xe000) +
  ",StopSel=" +
  String.fromCharCode(0xe001) +
  ",MaxWords=30,MinWords=12,MaxFragments=1";

function tsQuery(query: string) {
  return sql`websearch_to_tsquery('simple', ${query})`;
}

function pageMatchExists(query: string) {
  const parsed = tsQuery(query);
  return sql<boolean>`
    exists (
      select 1
      from ${gazetteRecordDocuments} as record_document
      inner join ${gazettePages} as archive_page
        on archive_page.document_id = record_document.document_id
      where record_document.record_id = ${gazetteRecords.id}
        and archive_page.search_vector @@ ${parsed}
    )
  `;
}

/**
 * Search Gazette metadata and extracted page text using the generated
 * PostgreSQL tsvector columns and GIN indexes. Each Gazette appears once,
 * with the best matching PDF page attached when the text search found one.
 */
async function searchGazetteArchiveFullText(input: ArchiveSearchInput) {
  const database = getDatabase();
  const conditions: SQL[] = [];

  if (input.query) {
    const parsed = tsQuery(input.query);
    conditions.push(
      or(
        sql<boolean>`${gazetteRecords.searchVector} @@ ${parsed}`,
        pageMatchExists(input.query),
      )!,
    );
  }
  if (input.department) {
    conditions.push(eq(gazetteRecords.department, input.department));
  }
  if (input.classification) {
    conditions.push(eq(gazetteRecords.classification, input.classification));
  }
  if (input.dateFrom) {
    conditions.push(gte(gazetteRecords.listedDate, input.dateFrom));
  }
  if (input.dateTo) {
    conditions.push(lte(gazetteRecords.listedDate, input.dateTo));
  }

  const parsed = input.query ? tsQuery(input.query) : null;
  const score = parsed
    ? sql<number>`
        greatest(
          ts_rank_cd(${gazetteRecords.searchVector}, ${parsed}),
          coalesce((
            select max(ts_rank_cd(archive_page.search_vector, ${parsed}))
            from ${gazetteRecordDocuments} as record_document
            inner join ${gazettePages} as archive_page
              on archive_page.document_id = record_document.document_id
            where record_document.record_id = ${gazetteRecords.id}
          ), 0)
        )
      `
    : sql<number>`0::real`;

  const matchedPage = parsed
    ? sql<number | null>`(
        select archive_page.page_number
        from ${gazetteRecordDocuments} as record_document
        inner join ${gazettePages} as archive_page
          on archive_page.document_id = record_document.document_id
        where record_document.record_id = ${gazetteRecords.id}
          and archive_page.search_vector @@ ${parsed}
        order by
          ts_rank_cd(archive_page.search_vector, ${parsed}) desc,
          archive_page.page_number asc,
          record_document.document_id asc,
          record_document.relationship_type asc,
          archive_page.extraction_method asc
        limit 1
      )`
    : sql<number | null>`null::integer`;

  // Keep the page link and relationship label tied to the exact document
  // that produced the selected full-text match, not always the primary PDF.
  const matchedSourcePdfUrl = parsed
    ? sql<string | null>`(
        select matched_source_document.canonical_pdf_url
        from ${gazetteRecordDocuments} as record_document
        inner join ${gazettePages} as archive_page
          on archive_page.document_id = record_document.document_id
        inner join ${sourceDocuments} as matched_source_document
          on matched_source_document.id = record_document.document_id
        where record_document.record_id = ${gazetteRecords.id}
          and archive_page.search_vector @@ ${parsed}
        order by
          ts_rank_cd(archive_page.search_vector, ${parsed}) desc,
          archive_page.page_number asc,
          record_document.document_id asc,
          record_document.relationship_type asc,
          archive_page.extraction_method asc
        limit 1
      )`
    : sql<string | null>`null::text`;

  const matchedRelationshipType = parsed
    ? sql<string | null>`(
        select record_document.relationship_type
        from ${gazetteRecordDocuments} as record_document
        inner join ${gazettePages} as archive_page
          on archive_page.document_id = record_document.document_id
        where record_document.record_id = ${gazetteRecords.id}
          and archive_page.search_vector @@ ${parsed}
        order by
          ts_rank_cd(archive_page.search_vector, ${parsed}) desc,
          archive_page.page_number asc,
          record_document.document_id asc,
          record_document.relationship_type asc,
          archive_page.extraction_method asc
        limit 1
      )`
    : sql<string | null>`null::text`;

  const snippet = parsed
    ? sql<string | null>`coalesce(
        (
          select ts_headline(
            'simple',
            archive_page.extracted_text,
            ${parsed},
            ${HEADLINE_OPTIONS}
          )
          from ${gazetteRecordDocuments} as record_document
          inner join ${gazettePages} as archive_page
            on archive_page.document_id = record_document.document_id
          where record_document.record_id = ${gazetteRecords.id}
            and archive_page.search_vector @@ ${parsed}
          order by
            ts_rank_cd(archive_page.search_vector, ${parsed}) desc,
            archive_page.page_number asc,
            record_document.document_id asc,
            record_document.relationship_type asc,
            archive_page.extraction_method asc
          limit 1
        ),
        ts_headline(
          'simple',
          concat_ws(
            ' ',
            coalesce(${gazetteRecords.gazetteNumber}, ''),
            ${gazetteRecords.title},
            coalesce(${gazetteRecords.department}, ''),
            coalesce(${gazetteRecords.classification}, '')
          ),
          ${parsed},
          ${HEADLINE_OPTIONS}
        )
      )`
    : sql<string | null>`null::text`;

  const sortOrder =
    input.sort === "oldest"
      ? [
          sql`${gazetteRecords.listedDate} asc nulls last`,
          asc(gazetteRecords.gazetteNumber),
          asc(gazetteRecords.id),
        ]
      : input.sort === "number"
        ? [
            asc(gazetteRecords.gazetteNumber),
            sql`${gazetteRecords.listedDate} desc nulls last`,
            asc(gazetteRecords.id),
          ]
        : input.sort === "title"
          ? [
              asc(gazetteRecords.title),
              sql`${gazetteRecords.listedDate} desc nulls last`,
              asc(gazetteRecords.id),
            ]
          : input.sort === "newest"
            ? [
                sql`${gazetteRecords.listedDate} desc nulls last`,
                asc(gazetteRecords.gazetteNumber),
                asc(gazetteRecords.id),
              ]
            : [
                desc(score),
                sql`${gazetteRecords.listedDate} desc nulls last`,
                asc(gazetteRecords.id),
              ];

  const rows = await database
    .select({
      id: gazetteRecords.id,
      gazetteNumber: gazetteRecords.gazetteNumber,
      title: gazetteRecords.title,
      department: gazetteRecords.department,
      classification: gazetteRecords.classification,
      listedDate: gazetteRecords.listedDate,
      listedDateDisplay: gazetteRecords.listedDateDisplay,
      sourceUrl: gazetteRecords.sourceUrl,
      sourcePdfUrl: gazetteRecords.sourcePdfUrl,
      score,
      matchedPage,
      matchedSourcePdfUrl,
      matchedRelationshipType,
      snippet,
      totalCount: sql<number>`count(*) over()`,
    })
    .from(gazetteRecords)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(...sortOrder)
    .limit(input.pageSize)
    .offset((input.page - 1) * input.pageSize);

  let totalCount = Number(rows[0]?.totalCount ?? 0);
  if (rows.length === 0) {
    const [countRow] = await database
      .select({ totalCount: sql<number>`count(*)::int` })
      .from(gazetteRecords)
      .where(conditions.length > 0 ? and(...conditions) : undefined);
    totalCount = Number(countRow?.totalCount ?? 0);
  }

  return {
    results: rows.map(({ totalCount: _totalCount, ...record }) => record),
    totalCount,
    page: input.page,
    pageSize: input.pageSize,
    searchMode: "full_text" as const,
  };
}

/**
 * Search Gazette metadata without touching page-text tables. This is used
 * while the controlled PDF extraction/indexing stage has not populated pages,
 * and as a safe fallback if the full-text query is temporarily unavailable.
 */
async function searchGazetteMetadataOnly(input: ArchiveSearchInput) {
  const database = getDatabase();
  const conditions: SQL[] = [];

  if (input.query) {
    const terms = input.query.split(/\\s+/).filter(Boolean);
    conditions.push(
      and(
        ...terms.map((term) => {
          const escaped = term.replace(/[\\\\%_]/g, "\\\\  return {
    results: rows.map(({ totalCount: _totalCount, ...record }) => record),
    totalCount,
    page: input.page,
    pageSize: input.pageSize,
  };
}

/**
 * Fetch a stable Gazette record page with page-linked extracted text and
");
          const pattern = `%${escaped}%`;
          return or(
            ilike(gazetteRecords.gazetteNumber, pattern),
            ilike(gazetteRecords.title, pattern),
            ilike(gazetteRecords.department, pattern),
            ilike(gazetteRecords.classification, pattern),
          )!;
        }),
      )!,
    );
  }
  if (input.department) {
    conditions.push(eq(gazetteRecords.department, input.department));
  }
  if (input.classification) {
    conditions.push(eq(gazetteRecords.classification, input.classification));
  }
  if (input.dateFrom) {
    conditions.push(gte(gazetteRecords.listedDate, input.dateFrom));
  }
  if (input.dateTo) {
    conditions.push(lte(gazetteRecords.listedDate, input.dateTo));
  }

  const sortOrder =
    input.sort === "oldest"
      ? [
          sql`${gazetteRecords.listedDate} asc nulls last`,
          asc(gazetteRecords.gazetteNumber),
          asc(gazetteRecords.id),
        ]
      : input.sort === "number"
        ? [
            asc(gazetteRecords.gazetteNumber),
            sql`${gazetteRecords.listedDate} desc nulls last`,
            asc(gazetteRecords.id),
          ]
        : input.sort === "title"
          ? [
              asc(gazetteRecords.title),
              sql`${gazetteRecords.listedDate} desc nulls last`,
              asc(gazetteRecords.id),
            ]
          : [
              sql`${gazetteRecords.listedDate} desc nulls last`,
              asc(gazetteRecords.gazetteNumber),
              asc(gazetteRecords.id),
            ];

  const rows = await database
    .select({
      id: gazetteRecords.id,
      gazetteNumber: gazetteRecords.gazetteNumber,
      title: gazetteRecords.title,
      department: gazetteRecords.department,
      classification: gazetteRecords.classification,
      listedDate: gazetteRecords.listedDate,
      listedDateDisplay: gazetteRecords.listedDateDisplay,
      sourceUrl: gazetteRecords.sourceUrl,
      sourcePdfUrl: gazetteRecords.sourcePdfUrl,
      score: sql<number>`0::real`,
      matchedPage: sql<number | null>`null::integer`,
      matchedSourcePdfUrl: sql<string | null>`null::text`,
      matchedRelationshipType: sql<string | null>`null::text`,
      snippet: sql<string>`concat_ws(
        ' ',
        coalesce(${gazetteRecords.gazetteNumber}, ''),
        ${gazetteRecords.title},
        coalesce(${gazetteRecords.department}, ''),
        coalesce(${gazetteRecords.classification}, '')
      )`,
      totalCount: sql<number>`count(*) over()`,
    })
    .from(gazetteRecords)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(...sortOrder)
    .limit(input.pageSize)
    .offset((input.page - 1) * input.pageSize);

  let totalCount = Number(rows[0]?.totalCount ?? 0);
  if (rows.length === 0) {
    const [countRow] = await database
      .select({ totalCount: sql<number>`count(*)::int` })
      .from(gazetteRecords)
      .where(conditions.length > 0 ? and(...conditions) : undefined);
    totalCount = Number(countRow?.totalCount ?? 0);
  }

  return {
    results: rows.map(({ totalCount: _totalCount, ...record }) => record),
    totalCount,
    page: input.page,
    pageSize: input.pageSize,
    searchMode: "metadata_only" as const,
  };
}

/**
 * Use metadata-only search until extracted PDF pages are available. If the
 * full-text query encounters a runtime problem, degrade safely to metadata
 * matching instead of making the entire archive unavailable.
 */
export async function searchGazetteArchive(input: ArchiveSearchInput) {
  const database = getDatabase();

  try {
    const [pageCount] = await database
      .select({ count: sql<number>`count(*)::int` })
      .from(gazettePages);
    if (Number(pageCount?.count ?? 0) === 0) {
      return searchGazetteMetadataOnly(input);
    }
  } catch (cause) {
    console.error(
      "[archive-search] Could not inspect extracted page index; using metadata search",
      cause,
    );
    return searchGazetteMetadataOnly(input);
  }

  try {
    return await searchGazetteArchiveFullText(input);
  } catch (cause) {
    if (!input.query) throw cause;
    console.error(
      "[archive-search] Full-text query failed; using metadata search",
      cause,
    );
    return searchGazetteMetadataOnly(input);
  }
}

/**
 * Fetch a stable Gazette record page with page-linked extracted text and
 * explicitly evidenced related-record relationships.
 */
export async function getArchiveGazetteById(id: string) {
  const database = getDatabase();
  const [record] = await database
    .select()
    .from(gazetteRecords)
    .where(eq(gazetteRecords.id, id))
    .limit(1);

  if (!record) return null;

  const documentRows = await database
    .select({
      documentId: sourceDocuments.id,
      sourcePdfUrl: sourceDocuments.canonicalPdfUrl,
      relationshipType: gazetteRecordDocuments.relationshipType,
      evidenceNote: gazetteRecordDocuments.evidenceNote,
    })
    .from(gazetteRecordDocuments)
    .innerJoin(
      sourceDocuments,
      eq(sourceDocuments.id, gazetteRecordDocuments.documentId),
    )
    .where(eq(gazetteRecordDocuments.recordId, id));

  const pageRows = await database
    .select({
      pageNumber: gazettePages.pageNumber,
      extractionMethod: gazettePages.extractionMethod,
      extractedText: gazettePages.extractedText,
      ocrConfidence: gazettePages.ocrConfidence,
      extractedAt: gazettePages.extractedAt,
      documentId: gazettePages.documentId,
      sourcePdfUrl: sourceDocuments.canonicalPdfUrl,
    })
    .from(gazetteRecordDocuments)
    .innerJoin(
      sourceDocuments,
      eq(sourceDocuments.id, gazetteRecordDocuments.documentId),
    )
    .innerJoin(
      gazettePages,
      eq(gazettePages.documentId, gazetteRecordDocuments.documentId),
    )
    .where(
      and(
        eq(gazetteRecordDocuments.recordId, id),
        sql`(
          select count(distinct page_limit.page_number)
          from ${gazettePages} as page_limit
          where page_limit.document_id = ${gazettePages.documentId}
            and page_limit.page_number <= ${gazettePages.pageNumber}
        ) <= 200`,
      ),
    )
    .orderBy(
      asc(gazettePages.documentId),
      asc(gazettePages.pageNumber),
      asc(gazettePages.extractionMethod),
    );

  // Prefer the richest extracted text when the same source page has both
  // selectable text and OCR results. Preserve separate linked documents.
  const pageMap = new Map();
  for (const page of pageRows) {
    const key = page.documentId + ":" + page.pageNumber;
    const previous = pageMap.get(key);
    if (
      !previous ||
      page.extractedText.length > previous.extractedText.length
    ) {
      pageMap.set(key, page);
    }
  }
  const pages = [...pageMap.values()].sort(
    (left, right) =>
      left.documentId.localeCompare(right.documentId) ||
      left.pageNumber - right.pageNumber,
  );

  const documents = uniqueArchiveSourceDocuments(documentRows).map(
    (document) => ({
      ...document,
      pages: pages.filter((page) => page.documentId === document.documentId),
    }),
  );

  const relationRows = await database
    .select({
      id: gazetteRelations.id,
      fromRecordId: gazetteRelations.fromRecordId,
      toRecordId: gazetteRelations.toRecordId,
      relationshipType: gazetteRelations.relationshipType,
      evidenceUrl: gazetteRelations.evidenceUrl,
      evidenceNote: gazetteRelations.evidenceNote,
      verified: gazetteRelations.verified,
    })
    .from(gazetteRelations)
    .where(
      or(
        eq(gazetteRelations.fromRecordId, id),
        eq(gazetteRelations.toRecordId, id),
      ),
    )
    .orderBy(
      asc(gazetteRelations.relationshipType),
      asc(gazetteRelations.fromRecordId),
      asc(gazetteRelations.toRecordId),
    );

  const relatedIds = [
    ...new Set(
      relationRows.map((relation) =>
        relation.fromRecordId === id
          ? relation.toRecordId
          : relation.fromRecordId,
      ),
    ),
  ];
  const relatedRecords =
    relatedIds.length > 0
      ? await database
          .select({
            id: gazetteRecords.id,
            gazetteNumber: gazetteRecords.gazetteNumber,
            title: gazetteRecords.title,
            department: gazetteRecords.department,
            listedDateDisplay: gazetteRecords.listedDateDisplay,
          })
          .from(gazetteRecords)
          .where(inArray(gazetteRecords.id, relatedIds))
      : [];
  const relatedById = new Map(
    relatedRecords.map((related) => [related.id, related]),
  );
  const relationships = relationRows.map((relation) => ({
    ...relation,
    relatedRecord:
      relatedById.get(
        relation.fromRecordId === id
          ? relation.toRecordId
          : relation.fromRecordId,
      ) ?? null,
  }));

  return { record, pages, documents, relationships };
}
