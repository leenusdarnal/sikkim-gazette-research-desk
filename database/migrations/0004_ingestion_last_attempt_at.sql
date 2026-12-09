-- Separate the current execution lease from the durable attempt timestamp.
ALTER TABLE ingestion_runs
  ADD COLUMN IF NOT EXISTS last_attempt_at timestamptz;

UPDATE ingestion_runs
SET last_attempt_at = COALESCE(started_at, finished_at)
WHERE last_attempt_at IS NULL
  AND (started_at IS NOT NULL OR finished_at IS NOT NULL);

-- After preserving the old timestamp, clear expired/non-active leases.
UPDATE ingestion_runs
SET started_at = NULL
WHERE status <> 'running' AND started_at IS NOT NULL;
