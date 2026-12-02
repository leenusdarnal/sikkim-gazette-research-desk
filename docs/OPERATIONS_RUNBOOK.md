# Gazette Desk — Operations and Recovery Runbook

**Status:** operational draft; live database, backup and restore procedures have not yet been exercised.

This runbook applies to the Sikkim Gazette Desk application and its PostgreSQL archive. The official Gazette portal and original Gazette PDFs remain the authoritative sources. The archive database stores indexed metadata, source identities, page text and provenance; it is not a replacement for the official documents.

## 1. Required configuration

Before the archive or scheduled ingestion is activated, the owner must authorize a PostgreSQL provider and configure these Vercel environment variables:

| Variable | Purpose | Handling |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection used by the server-only Neon/Drizzle adapter | Secret; never commit or print |
| `CRON_SECRET` | Bearer token for `/api/cron/ingest` | Generate a random value of at least 32 characters; keep private |

Generate a secret locally with:

```sh
openssl rand -hex 32
```

Add the values to the Vercel project’s environment settings for the intended deployment environments. Do not put either value in GitHub Actions logs, source files, screenshots, issue comments or public support requests. Redeploy after changing environment variables.

The archive endpoints intentionally return an unavailable response when the database is missing or unreachable. The cron endpoint returns 503 when `CRON_SECRET` is not configured and 401 for an invalid bearer token.

## 2. First-time database setup

1. Confirm the approved provider, region, plan limits, backup policy and authorized operators.
2. Create a database and record its connection string in the approved secret manager.
3. Configure `DATABASE_URL` in Vercel.
4. Apply `database/migrations/0001_initial.sql` to the intended empty database using the provider’s supported SQL console or a secured PostgreSQL client.
5. Check that the expected tables, indexes and constraints exist. In particular, the migration must include the one-active-ingestion-run partial unique index.
6. Deploy the application only after the user has approved deployment.
7. Request `GET /api/health`; HTTP 200 indicates that a simple database query succeeded. HTTP 503 means the database is not ready. The response intentionally exposes only `ok` or `unavailable`.
8. Open `/archive`; it should show a clear unavailable state until records have been ingested. No results must not be confused with a successful empty archive.

Do not apply the initial migration to a database containing unrelated data. Review the SQL and target database before execution.

## 3. Scheduled ingestion

The Vercel Cron schedule is declared in `vercel.json` and calls `/api/cron/ingest` once daily at 02:00 UTC. Each invocation processes one bounded official portal page and records progress in the ingestion-run ledger. A complete backfill therefore requires multiple scheduled invocations.

Successful responses include the run ID, page processed, next cursor and counts for records seen, inserted, updated and failed. Expected terminal states are:

- `queued`: another page remains for the next invocation.
- `completed`: all pages have been processed without row failures.
- `partial`: the last page was processed but one or more rows failed validation or persistence.
- `already-running`: a current run lease is active and the invocation did not start duplicate work.

The endpoint uses bearer authentication and must not be called from a browser or exposed through a public UI. Verify the actual request header in a controlled deployment before enabling the schedule.

### Routine checks

After enabling the schedule, inspect the Vercel Function logs and the database ingestion run/record tables. Confirm that:

- a run is claimed exactly once;
- the page cursor advances only after that page has been attempted and recorded;
- a failed invocation queues the same page for retry;
- row-level failures are visible in run counters;
- repeated ingestion does not create duplicate Gazette identities or source documents;
- a long-running backfill remains bounded to one portal page per invocation.

If the cron endpoint returns 401, check the Vercel Cron authorization header and `CRON_SECRET`. If it returns 503, check database configuration, migration state and database availability. If it returns 502, check official portal availability and the function logs. Never paste secrets into logs or tickets.

## 4. Backup and restore

**No live backup schedule or restore test has been performed as part of repository implementation.** The database owner must select retention and recovery-point objectives before production approval.

At minimum:

1. Enable the database provider’s supported automated backups or point-in-time recovery if included in the approved plan.
2. Set a documented retention period with the service owner; do not assume a free tier includes a particular retention window.
3. Before a migration or bulk backfill, create a manual backup where the provider permits it.
4. Store backups outside the application repository in access-controlled storage. Do not commit dumps or credentials.
5. Record the backup timestamp, database/environment, operator and restore point without recording the connection string.
6. Perform a restore rehearsal into a separate, disposable database before relying on the backup policy.

Example manual export using a secured shell and a provider-issued connection string:

```sh
umask 077
mkdir -p private-backups
pg_dump --format=custom --no-owner --no-acl "$DATABASE_URL" \
  --file "private-backups/gazette-archive-$(date -u +%Y%m%dT%H%M%SZ).dump"
```

Restore only into a separately verified recovery database, never blindly into production:

```sh
pg_restore --clean --if-exists --no-owner --no-acl \
  --dbname="$RESTORE_DATABASE_URL" \
  private-backups/gazette-archive-YYYYMMDDTHHMMSSZ.dump
```

After restore, verify table/index presence, record counts, ingestion-run state, search results, source PDF identities and page references. Delete the temporary restore database and backup copies according to the approved retention policy. These commands are examples; validate compatibility with the selected provider and PostgreSQL version before operational use.

## 5. Incident response and rollback

### Archive search unavailable

1. Check `/api/health` and recent Vercel function logs.
2. Verify `DATABASE_URL` exists in the correct environment without printing its value.
3. Verify the migration has been applied and the database is accepting connections.
4. Check provider status, quota/connection limits and recent schema changes.
5. Keep the live portal search available; do not fabricate archived records or silently fall back to an unindexed result set.

### Ingestion stalled or partial

1. Inspect the latest ingestion run and its cursor page.
2. Check `CRON_SECRET` configuration and whether the request was authorized.
3. Review the generic run error and server logs for upstream portal, database or schema failures.
4. Retry only after correcting the cause. The runner is designed to keep the current cursor when an invocation fails.
5. Do not delete run-ledger rows or manually advance the cursor without preserving an audit trail.

### Application regression

1. Pause scheduled ingestion through the deployment configuration if it is contributing to the incident.
2. Roll back to the last known-good Vercel deployment using the project’s approved deployment process.
3. Do not roll back or drop database tables automatically with an application rollback.
4. Preserve logs and ingestion state for diagnosis.
5. Re-run smoke and acceptance tests before restoring the schedule.

## 6. Release and operational acceptance checklist

- [ ] Database provider, plan, region, owner and recovery policy approved.
- [ ] Migration applied to the intended database and schema checked.
- [ ] `DATABASE_URL` and `CRON_SECRET` configured as secrets.
- [ ] Readiness endpoint returns 200 against the intended deployment.
- [ ] Cron authorization verified; invalid and missing secrets fail closed.
- [ ] At least one bounded ingestion run completed against live Gazette portal data.
- [ ] Retry, resume and duplicate handling verified against the live database.
- [ ] Indexed search and stable Gazette detail pages checked with real records and source-page references.
- [ ] Backup created and restore rehearsal completed on a separate database.
- [ ] Monitoring/alert ownership and incident contacts documented.
- [ ] Cross-browser, physical-device, accessibility, security and production smoke evidence recorded.
- [ ] Public/restricted access decision approved before removing noindex settings or changing deployment protection.
- [ ] Production deployment explicitly approved by the owner.

## 7. Known implementation boundaries

- The PDF remains in the browser for viewing/OCR and is not uploaded by the browser OCR flow.
- The ingestion schedule currently advances one portal page per daily invocation. It is intentionally bounded and is not a high-frequency crawler.
- The archive is not operational until the database provider is authorized and configured.
- Readiness only proves a simple database query worked at the time of the request; it does not prove ingestion, search correctness, backup validity or production availability.
- Automated CI is not a substitute for real-browser, screen-reader, physical-device, security-review or restore evidence.
