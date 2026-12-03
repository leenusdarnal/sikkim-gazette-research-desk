import { sql, type SQL } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  char,
  check,
  customType,
  date,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

export const gazetteRecords = pgTable(
  "gazette_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    identityKey: text("identity_key").notNull().unique(),
    gazetteNumber: text("gazette_number"),
    title: text("title").notNull(),
    classification: text("classification"),
    department: text("department"),
    listedDate: date("listed_date", { mode: "string" }),
    listedDateDisplay: text("listed_date_display"),
    sourceUrl: text("source_url").notNull(),
    sourcePdfUrl: text("source_pdf_url").notNull(),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    searchVector: tsvector("search_vector")
      .notNull()
      .generatedAlwaysAs(
        (): SQL =>
          sql`to_tsvector(
            'simple',
            coalesce(${gazetteRecords.gazetteNumber}, '') || ' ' ||
            coalesce(${gazetteRecords.title}, '') || ' ' ||
            coalesce(${gazetteRecords.classification}, '') || ' ' ||
            coalesce(${gazetteRecords.department}, '')
          )`,
      ),
  },
  (table) => [
    check(
      "gazette_records_identity_key_length",
      sql`length(${table.identityKey}) BETWEEN 1 AND 2048`,
    ),
    check(
      "gazette_records_source_url_https",
      sql`${table.sourceUrl} ~ '^https://'`,
    ),
    check(
      "gazette_records_pdf_url_official",
      sql`
        ${table.sourcePdfUrl} ~
        '^https://(www[.])?sikkim[.]gov[.]in/uploads/Gazette/'
      `,
    ),
    index("gazette_records_listed_date_idx").on(table.listedDate),
    index("gazette_records_department_idx").on(table.department),
    index("gazette_records_gazette_number_idx").on(table.gazetteNumber),
    index("gazette_records_search_idx").using("gin", table.searchVector),
  ],
);

export const sourceDocuments = pgTable(
  "source_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sha256: char("sha256", { length: 64 }).notNull().unique(),
    canonicalPdfUrl: text("canonical_pdf_url").notNull(),
    contentType: text("content_type").default("application/pdf").notNull(),
    byteSize: bigint("byte_size", { mode: "number" }),
    etag: text("etag"),
    lastModified: text("last_modified"),
    fetchedAt: timestamp("fetched_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    check(
      "source_documents_hash_format",
      sql`${table.sha256} ~ '^[0-9a-f]{64}$'`,
    ),
    check(
      "source_documents_pdf_url_official",
      sql`
        ${table.canonicalPdfUrl} ~
        '^https://(www[.])?sikkim[.]gov[.]in/uploads/Gazette/'
      `,
    ),
    check(
      "source_documents_pdf_type",
      sql`${table.contentType} = 'application/pdf'`,
    ),
    check(
      "source_documents_size_nonnegative",
      sql`${table.byteSize} IS NULL OR ${table.byteSize} >= 0`,
    ),
    index("source_documents_url_idx").on(table.canonicalPdfUrl),
  ],
);

export const gazetteRecordDocuments = pgTable(
  "gazette_record_documents",
  {
    recordId: uuid("record_id")
      .notNull()
      .references(() => gazetteRecords.id, { onDelete: "cascade" }),
    documentId: uuid("document_id")
      .notNull()
      .references(() => sourceDocuments.id, { onDelete: "restrict" }),
    relationshipType: text("relationship_type")
      .default("primary_pdf")
      .notNull(),
    evidenceNote: text("evidence_note"),
    linkedAt: timestamp("linked_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.recordId, table.documentId, table.relationshipType],
    }),
    check(
      "gazette_record_documents_relationship",
      sql`
        ${table.relationshipType} IN (
          'primary_pdf', 'amendment', 'corrigendum', 'attachment', 'related'
        )
      `,
    ),
    index("gazette_record_documents_document_idx").on(table.documentId),
  ],
);

export const gazettePages = pgTable(
  "gazette_pages",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => sourceDocuments.id, { onDelete: "cascade" }),
    pageNumber: integer("page_number").notNull(),
    extractionMethod: text("extraction_method").notNull(),
    extractedText: text("extracted_text").default("").notNull(),
    characterCount: integer("character_count").default(0).notNull(),
    ocrConfidence: numeric("ocr_confidence", {
      precision: 5,
      scale: 2,
    }),
    extractedAt: timestamp("extracted_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    searchVector: tsvector("search_vector")
      .notNull()
      .generatedAlwaysAs(
        (): SQL =>
          sql`
            to_tsvector('simple', coalesce(${gazettePages.extractedText}, ''))
          `,
      ),
  },
  (table) => [
    check("gazette_pages_positive_page", sql`${table.pageNumber} > 0`),
    check(
      "gazette_pages_method",
      sql`${table.extractionMethod} IN ('pdf_text', 'ocr')`,
    ),
    check("gazette_pages_character_count", sql`${table.characterCount} >= 0`),
    check(
      "gazette_pages_confidence",
      sql`
        ${table.ocrConfidence} IS NULL OR (
          ${table.ocrConfidence} >= 0 AND ${table.ocrConfidence} <= 100
        )
      `,
    ),
    unique("gazette_pages_document_page_method").on(
      table.documentId,
      table.pageNumber,
      table.extractionMethod,
    ),
    index("gazette_pages_search_idx").using("gin", table.searchVector),
    index("gazette_pages_document_page_idx").on(
      table.documentId,
      table.pageNumber,
    ),
  ],
);

export const ingestionRuns = pgTable(
  "ingestion_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    triggerType: text("trigger_type").default("manual").notNull(),
    status: text("status").default("queued").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    cursorPage: integer("cursor_page").default(1).notNull(),
    recordsSeen: integer("records_seen").default(0).notNull(),
    recordsInserted: integer("records_inserted").default(0).notNull(),
    recordsUpdated: integer("records_updated").default(0).notNull(),
    recordsFailed: integer("records_failed").default(0).notNull(),
    errorSummary: text("error_summary"),
    createdAt: createdAt(),
  },
  (table) => [
    check(
      "ingestion_runs_status",
      sql`
        ${table.status} IN (
          'queued', 'running', 'completed', 'partial', 'failed', 'cancelled'
        )
      `,
    ),
    check(
      "ingestion_runs_trigger",
      sql`${table.triggerType} IN ('manual', 'cron', 'backfill', 'recovery')`,
    ),
    check("ingestion_runs_cursor", sql`${table.cursorPage} > 0`),
    check(
      "ingestion_runs_counts",
      sql`
        ${table.recordsSeen} >= 0 AND ${table.recordsInserted} >= 0 AND
        ${table.recordsUpdated} >= 0 AND ${table.recordsFailed} >= 0
      `,
    ),
    index("ingestion_runs_created_idx").on(table.createdAt),
    uniqueIndex("ingestion_runs_one_active_idx")
      .on(sql`(true)`)
      .where(sql`${table.status} IN ('queued', 'running')`),
  ],
);

export const ingestionRunRecords = pgTable(
  "ingestion_run_records",
  {
    runId: uuid("run_id")
      .notNull()
      .references(() => ingestionRuns.id, { onDelete: "cascade" }),
    identityKey: text("identity_key").notNull(),
    status: text("status").notNull(),
    attempts: integer("attempts").default(1).notNull(),
    errorMessage: text("error_message"),
    processedAt: timestamp("processed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.runId, table.identityKey] }),
    check(
      "ingestion_run_records_status",
      sql`
        ${table.status} IN (
          'inserted', 'updated', 'unchanged', 'failed', 'skipped'
        )
      `,
    ),
    check("ingestion_run_records_attempts", sql`${table.attempts} > 0`),
  ],
);

export const gazetteRelations = pgTable(
  "gazette_relations",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    fromRecordId: uuid("from_record_id")
      .notNull()
      .references(() => gazetteRecords.id, { onDelete: "cascade" }),
    toRecordId: uuid("to_record_id")
      .notNull()
      .references(() => gazetteRecords.id, { onDelete: "cascade" }),
    relationshipType: text("relationship_type").notNull(),
    evidenceUrl: text("evidence_url").notNull(),
    evidenceNote: text("evidence_note"),
    verified: boolean("verified").default(false).notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    check(
      "gazette_relations_not_self",
      sql`${table.fromRecordId} <> ${table.toRecordId}`,
    ),
    check(
      "gazette_relations_type",
      sql`
        ${table.relationshipType} IN (
          'amends', 'amended_by', 'corrigendum_to',
          'supersedes', 'superseded_by', 'related'
        )
      `,
    ),
    unique("gazette_relations_unique").on(
      table.fromRecordId,
      table.toRecordId,
      table.relationshipType,
    ),
    index("gazette_relations_from_idx").on(table.fromRecordId),
    index("gazette_relations_to_idx").on(table.toRecordId),
  ],
);

export type GazetteRecord = typeof gazetteRecords.$inferSelect;
export type NewGazetteRecord = typeof gazetteRecords.$inferInsert;
export type SourceDocument = typeof sourceDocuments.$inferSelect;
export type GazettePage = typeof gazettePages.$inferSelect;
export type IngestionRun = typeof ingestionRuns.$inferSelect;


export const documentTextExtractions = pgTable(
  "document_text_extractions",
  {
    documentId: uuid("document_id")
      .primaryKey()
      .references(() => sourceDocuments.id, { onDelete: "cascade" }),
    status: text("status").default("pending").notNull(),
    pageCount: integer("page_count"),
    nextPage: integer("next_page").default(1).notNull(),
    pagesExtracted: integer("pages_extracted").default(0).notNull(),
    charactersExtracted: integer("characters_extracted").default(0).notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "document_text_extractions_status",
      sql`${table.status} IN (
        'pending', 'processing', 'completed', 'needs_ocr', 'truncated'
      )`,
    ),
    check(
      "document_text_extractions_page_count",
      sql`${table.pageCount} IS NULL OR ${table.pageCount} >= 1`,
    ),
    check(
      "document_text_extractions_next_page",
      sql`${table.nextPage} >= 1`,
    ),
    check(
      "document_text_extractions_pages",
      sql`${table.pagesExtracted} >= 0`,
    ),
    check(
      "document_text_extractions_characters",
      sql`${table.charactersExtracted} >= 0`,
    ),
    index("document_text_extractions_queue_idx").on(
      table.status,
      table.updatedAt,
    ),
  ],
);

export type DocumentTextExtraction =
  typeof documentTextExtractions.$inferSelect;
