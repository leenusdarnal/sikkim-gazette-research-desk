# Gazette Desk database and archive architecture

**Status:** implementation proposal; database not provisioned  
**Preferred provider:** Neon Postgres through the Vercel Marketplace  
**Preferred initial region:** Singapore (`ap-southeast-1`), subject to Vercel Function region alignment  
**Binary PDF storage:** defer; keep the official Gazette PDF as the canonical source

## Provider evaluation

| Criterion | Neon through Vercel Marketplace | Supabase |
| --- | --- | --- |
| Vercel integration | Native Marketplace integration; injects database credentials into the project | Listed as a Marketplace provider |
| Free starting point | $0 plan; current Neon announcement lists 1 GB Postgres storage, 100 CU-hours/project/month and 5 GB public transfer | $0 plan; 500 MB database, 5 GB egress and free projects pause after one week of inactivity |
| India region | Singapore is the nearest region listed in Neon's current regional latency dashboard; Mumbai is not listed there | Dedicated Mumbai region (`ap-south-1`) is listed |
| Serverless fit | Autoscaling/scale-to-zero and pooled/serverless connection options | Standard Postgres and connection pooling; free tier is paused after inactivity |
| Recovery caveat | Free plan has a limited restore window; production backup policy still required | Free plan has no automatic backups or PITR; Pro starts at $25/month and includes seven days of daily backups |

**Recommendation:** start with Neon via Vercel Marketplace on the free plan for the initial ingestion prototype, with Vercel Functions pinned to Singapore (`sin1`) to avoid a cross-region database hop. Re-check latency from India and actual Vercel region availability before production. The free allowance is not a production availability or backup guarantee; establish an independent backup/restore process and review usage before public release.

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

The SQL migration and Drizzle schema use UUID primary keys, foreign keys, check constraints, uniqueness constraints and GIN full-text indexes. The schema/migration consistency tests run in CI. Drizzle ORM is pinned to 0.45.4. A lazy Neon HTTP adapter now validates `DATABASE_URL` and initializes only in server-only code; no network request is made until a query runs. The adapter is not used until the Neon integration is authorized. All times are stored as `timestamptz`; portal dates are stored as `date` only after validated normalization, while the original displayed date remains available.

## Ingestion and search invariants

1. The official portal listing and original PDF remain the source of truth.
2. Record identity is separate from document identity. Repeated PDF URLs never cause portal records to be merged.
3. Upserts use the same normalized listing identity fields as the current `getGazetteRecordKey` helper, stored as `identity_key`; document content is deduplicated by SHA-256, while the source URL is retained.
4. Each extracted page is keyed by document, page number and extraction method. OCR never overwrites selectable-text evidence.
5. Every derived page retains a link to its source document and original page number.
6. Ingestion runs are resumable and record individual failures; one malformed Gazette must not abort a whole batch.
7. Search results return the Gazette record, matched page number, extraction method and snippet.
8. No user accounts, private notes or access-controlled collections are introduced until access policy is approved.

## Provisioning gate

No database or paid resource has been created. To activate this architecture, the project owner must install/authorize the Neon integration in Vercel Marketplace, select the account and billing owner, and provide the project with the resulting `DATABASE_URL` secret. Do not commit credentials or add a real connection string to GitHub. Before production ingestion, approve the region, spend limits, backup target, restore test and data-retention policy.

## Storage decision

Do not mirror official PDFs into Vercel Blob at this stage. The existing same-origin proxy already retrieves official PDFs, while the archive needs normalized metadata, document hashes and page text for search. Store extracted text in Postgres first; add object storage only if reproducible extraction artifacts, long-term PDF preservation or source availability requirements justify the additional storage and transfer cost.
