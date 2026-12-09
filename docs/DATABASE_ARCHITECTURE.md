# Gazette Desk database and archive architecture

**Status:** provisioned and migration verified on 3 December 2026  
**Active provider:** Neon Postgres through the Vercel Marketplace  
**Actual database region:** AWS US East (`aws-us-east-1`); this is not an India or Singapore region  
**Binary PDF storage:** defer; keep the official Gazette PDF as the canonical source

## Provider evaluation

| Criterion | Neon through Vercel Marketplace | Supabase |
| --- | --- | --- |
| Vercel integration | Native Marketplace integration; injects database credentials into the project | Listed as a Marketplace provider |
| Free starting point | $0 plan; current Neon announcement lists 1 GB Postgres storage, 100 CU-hours/project/month and 5 GB public transfer | $0 plan; 500 MB database, 5 GB egress and free projects pause after one week of inactivity |
| India region | Singapore is the nearest region listed in Neon's current regional latency dashboard; Mumbai is not listed there | Dedicated Mumbai region (`ap-south-1`) is listed |
| Serverless fit | Autoscaling/scale-to-zero and pooled/serverless connection options | Standard Postgres and connection pooling; free tier is paused after inactivity |
| Recovery caveat | Free plan has a limited restore window; production backup policy still required | Free plan has no automatic backups or PITR; Pro starts at $25/month and includes seven days of daily backups |

**Deployment decision:** Neon was selected and provisioned through Vercel Marketplace. The live database is in `aws-us-east-1` (US East), not Singapore or India. No Vercel Function-region change has been made as part of this verification. The current topology therefore has a cross-region latency consideration for users and functions in India. Measure actual request latency before changing regions; moving the Neon database is a separate migration decision requiring a target-region choice, backup, restore and cutover plan. The current plan's backup/restore guarantees and usage limits must be reviewed before public release.

Supabase is a credible alternative if Mumbai data locality is more important than the Vercel-native setup and Neon free-tier storage allowance. Its Free plan currently provides 500 MB database storage and pauses inactive projects after one week; Pro starts at $25/month and includes daily backups for seven days.

Sources (official):
- [Vercel Marketplace — Neon](https://vercel.com/marketplace/neon)
- [Neon — Free plan update (2 October 2026)](https://neon.com/blog/neon-free-plan-1-gb-per-project)
- [Neon — regional latency dashboard](https://neon.com/demos/regional-latency)
- [Supabase — pricing](https://supabase.com/pricing)
- [Supabase — available regions](https://supabase.com/docs/guides/platform/regions)

## Data design

The initial migration in `database/migrations/0001_initial.sql` and typed Drizzle schema in `src/lib/server/db/schema.ts` define:

- **gazette_records:** one row per distinct portal listing identity. Two portal rows must remain separate even if they share the same PDF URL.
- **source_documents:** a fetched source PDF identified by its SHA-256 hash, with canonical official URL and retrieval metadata. Original PDF bytes are not copied into object storage by this migration.
- **gazette_record_documents:** many-to-many provenance link between a listing row and its PDF, with a typed relationship. This preserves reused attachments without merging Gazette records.
- **gazette_pages:** page-specific extracted text, extraction method and optional OCR confidence. Search indexing is page-preserving.
- **ingestion_runs / ingestion_run_records:** resumable run metadata and per-record outcomes for retry, audit and operational reporting.
- **gazette_relations:** explicitly evidenced amendment/corrigendum/related-record links; relationship type and evidence are stored, not inferred.

The SQL migration and Drizzle schema use UUID primary keys, foreign keys, check constraints, uniqueness constraints and GIN full-text indexes. The schema/migration consistency tests run in CI. Drizzle ORM is pinned to 0.45.4. A lazy Neon HTTP adapter validates `DATABASE_URL` and initializes only in server-only code; no network request is made until a query runs. The adapter is connected to the provisioned Neon database. On 3 December 2026 the initial SQL migration was applied to production after temporary-branch validation; all seven Gazette tables, 23 public indexes and 84 table constraints were verified. A transactional temporary-table INSERT/SELECT check succeeded and was rolled back; no test rows remain. All times are stored as `timestamptz`; portal dates are stored as `date` only after validated normalization, while the original displayed date remains available.

## Ingestion and search invariants

1. The official portal listing and original PDF remain the source of truth.
2. Record identity is separate from document identity. Repeated PDF URLs never cause portal records to be merged.
3. Upserts use the same normalized listing identity fields as the current `getGazetteRecordKey` helper, stored as `identity_key`; document content is deduplicated by SHA-256, while the source URL is retained.
4. Each extracted page is keyed by document, page number and extraction method. OCR never overwrites selectable-text evidence.
5. Every derived page retains a link to its source document and original page number.
6. Ingestion runs are resumable and record individual failures; one malformed Gazette must not abort a whole batch.
7. Search results return the Gazette record, matched page number, extraction method and snippet.
8. No user accounts, private notes or access-controlled collections are introduced until access policy is approved.

## Provisioning and activation status

Neon is provisioned and connected to Vercel project `gazette-desk`; the production `DATABASE_URL` integration variables are present. The initial migration is applied and the deployed `/api/ready` endpoint returns HTTP 200. The production archive is still empty. The `CRON_SECRET` Production variable exists and the deployed unauthenticated cron route returns HTTP 401, but its value was not decrypted or inspected. No authenticated ingestion has been performed. Before the first ingestion, approve a bounded one-page test, confirm the official source page to process, and review the resulting records, document hashes, cursor and run ledger. Before routine ingestion/public release, approve spend limits, backup target, restore rehearsal, data-retention policy and the actual US East region's latency implications. Never commit credentials or print secret values.

## Storage decision

Do not mirror official PDFs into Vercel Blob at this stage. The existing same-origin proxy already retrieves official PDFs, while the archive needs normalized metadata, document hashes and page text for search. Store extracted text in Postgres first; add object storage only if reproducible extraction artifacts, long-term PDF preservation or source availability requirements justify the additional storage and transfer cost.


## Metadata-only indexing decision — 9 December 2026

The approved archive design indexes Gazette metadata only. Neon stores Gazette listing identity, Gazette number, title, department, classification, listed date, official listing URL, canonical official PDF URL, SHA-256 fingerprint, file size, HTTP validators, source-document relationships and evidenced Gazette-to-Gazette relationships.

**PDF binaries and PDF-derived text are not stored in the database.** The application does not run a server-side PDF text extraction or OCR indexing pipeline. Search covers Gazette metadata fields only. The detail page links directly to the original official Sikkim Government PDF; the browser PDF viewer may render the source document locally, but its contents are not persisted as an archive index.

The source-document fingerprint workflow may temporarily fetch an official PDF to calculate SHA-256 and byte size, then discard the bytes. The database stores only the fingerprint and source metadata. This is not PDF archiving or PDF text extraction.

Migration `0003_metadata_only_indexing.sql` removes the legacy `gazette_pages` and `document_text_extractions` tables. Gazette records, source-document fingerprints, document relationships, ingestion history and Gazette relationships are retained. The scheduled PDF extraction cron and server-side extraction worker are removed. The daily Gazette metadata ingestion schedule remains enabled.

Production read-only audit on 9 December 2026 found 80 Gazette records, 1 source-document fingerprint, 1 source-document relationship, 0 extracted page rows and 1 legacy pending extraction job. The latest ingestion run was queued at cursor page 9 with 80 records seen and 80 inserted. Continue the resumable metadata ingestion until all available portal pages have been indexed; do not infer that historical coverage is complete from the current row count.

The 03:00 UTC daily cron is reserved for source-document fingerprinting, not extraction. It selects one Gazette record without a primary source-document fingerprint, temporarily fetches the official PDF to calculate SHA-256 and byte size, stores only those values and HTTP validators, and discards the bytes. This gradually fills fingerprint coverage without storing PDFs or extracted text. The two scheduled jobs are metadata ingestion (02:00 UTC) and source fingerprinting (03:00 UTC).
