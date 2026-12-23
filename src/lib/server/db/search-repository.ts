import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import { uniqueArchiveSourceDocuments } from "./archive-source-documents.js";
import { getDatabase } from "./index.js";
import {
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

/** Metadata-only search: the database never indexes or stores PDF contents. */
export async function searchGazetteArchive(input: ArchiveSearchInput) {
  const database = getDatabase();
  const conditions: SQL[] = [];

  const rankExpression = input.query
    ? sql<number>`ts_rank(
        ${gazetteRecords.searchVector},
        plainto_tsquery('simple', ${input.query})
      )`
    : sql<number>`0::real`;

  if (input.query) {
    // Use the generated tsvector and its GIN index instead of four leading-
    // wildcard ILIKE scans per term. PostgreSQL maintains this index.
    conditions.push(
      sql`${gazetteRecords.searchVector} @@ plainto_tsquery('simple', ${input.query})`,
    );
  }
  if (input.department)
    conditions.push(eq(gazetteRecords.department, input.department));
  if (input.classification)
    conditions.push(eq(gazetteRecords.classification, input.classification));
  if (input.dateFrom)
    conditions.push(gte(gazetteRecords.listedDate, input.dateFrom));
  if (input.dateTo)
    conditions.push(lte(gazetteRecords.listedDate, input.dateTo));

  const relevanceOrder =
    input.query && input.sort === "relevance"
      ? [
          desc(rankExpression),
          sql`${gazetteRecords.listedDate} desc nulls last`,
          asc(gazetteRecords.gazetteNumber),
          asc(gazetteRecords.id),
        ]
      : null;

  const sortOrder =
    relevanceOrder ??
    (input.sort === "oldest"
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
            ]);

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
      score: rankExpression,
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
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(...sortOrder)
    .limit(input.pageSize)
    .offset((input.page - 1) * input.pageSize);

  let totalCount = Number(rows[0]?.totalCount ?? 0);
  if (!rows.length) {
    const [countRow] = await database
      .select({ totalCount: sql<number>`count(*)::int` })
      .from(gazetteRecords)
      .where(conditions.length ? and(...conditions) : undefined);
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

/** Return Gazette metadata, official source links and evidenced relationships. */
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

  const documents = uniqueArchiveSourceDocuments(documentRows).map(
    (document) => ({
      ...document,
      pages: [],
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
  const relatedRecords = relatedIds.length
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

  return { record, pages: [], documents, relationships };
}
