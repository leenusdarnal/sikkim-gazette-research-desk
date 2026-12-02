-- Gazette Desk archive schema, migration 0001.
-- Apply only after the owner provisions and authorizes the PostgreSQL database.

CREATE TABLE IF NOT EXISTS gazette_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identity_key text NOT NULL UNIQUE,
  gazette_number text,
  title text NOT NULL,
  classification text,
  department text,
  listed_date date,
  listed_date_display text,
  source_url text NOT NULL,
  source_pdf_url text NOT NULL,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  last_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gazette_records_identity_key_length CHECK (length(identity_key) BETWEEN 1 AND 2048),
  CONSTRAINT gazette_records_source_url_https CHECK (source_url ~ '^https://'),
  CONSTRAINT gazette_records_pdf_url_official CHECK (source_pdf_url ~ '^https://(www[.])?sikkim[.]gov[.]in/uploads/Gazette/')
);

CREATE INDEX IF NOT EXISTS gazette_records_listed_date_idx
  ON gazette_records (listed_date DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS gazette_records_department_idx
  ON gazette_records (department);
CREATE INDEX IF NOT EXISTS gazette_records_gazette_number_idx
  ON gazette_records (gazette_number);

ALTER TABLE gazette_records
  ADD COLUMN IF NOT EXISTS search_vector tsvector
  GENERATED ALWAYS AS (
    to_tsvector(
      'simple',
      coalesce(gazette_number, '') || ' ' ||
      coalesce(title, '') || ' ' ||
      coalesce(classification, '') || ' ' ||
      coalesce(department, '')
    )
  ) STORED;

CREATE INDEX IF NOT EXISTS gazette_records_search_idx
  ON gazette_records USING gin (search_vector);

CREATE TABLE IF NOT EXISTS source_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sha256 char(64) NOT NULL UNIQUE,
  canonical_pdf_url text NOT NULL,
  content_type text NOT NULL DEFAULT 'application/pdf',
  byte_size bigint,
  etag text,
  last_modified text,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT source_documents_hash_format CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  CONSTRAINT source_documents_pdf_url_official CHECK (canonical_pdf_url ~ '^https://(www[.])?sikkim[.]gov[.]in/uploads/Gazette/'),
  CONSTRAINT source_documents_pdf_type CHECK (content_type = 'application/pdf'),
  CONSTRAINT source_documents_size_nonnegative CHECK (byte_size IS NULL OR byte_size >= 0)
);

CREATE INDEX IF NOT EXISTS source_documents_url_idx
  ON source_documents (canonical_pdf_url);

CREATE TABLE IF NOT EXISTS gazette_record_documents (
  record_id uuid NOT NULL REFERENCES gazette_records(id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES source_documents(id) ON DELETE RESTRICT,
  relationship_type text NOT NULL DEFAULT 'primary_pdf',
  evidence_note text,
  linked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (record_id, document_id, relationship_type),
  CONSTRAINT gazette_record_documents_relationship CHECK (
    relationship_type IN ('primary_pdf', 'amendment', 'corrigendum', 'attachment', 'related')
  )
);

CREATE INDEX IF NOT EXISTS gazette_record_documents_document_idx
  ON gazette_record_documents (document_id);

CREATE TABLE IF NOT EXISTS gazette_pages (
  id bigserial PRIMARY KEY,
  document_id uuid NOT NULL REFERENCES source_documents(id) ON DELETE CASCADE,
  page_number integer NOT NULL,
  extraction_method text NOT NULL,
  extracted_text text NOT NULL DEFAULT '',
  character_count integer NOT NULL DEFAULT 0,
  ocr_confidence numeric(5,2),
  extracted_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gazette_pages_positive_page CHECK (page_number > 0),
  CONSTRAINT gazette_pages_method CHECK (extraction_method IN ('pdf_text', 'ocr')),
  CONSTRAINT gazette_pages_character_count CHECK (character_count >= 0),
  CONSTRAINT gazette_pages_confidence CHECK (
    ocr_confidence IS NULL OR (ocr_confidence >= 0 AND ocr_confidence <= 100)
  ),
  UNIQUE (document_id, page_number, extraction_method)
);

ALTER TABLE gazette_pages
  ADD COLUMN IF NOT EXISTS search_vector tsvector
  GENERATED ALWAYS AS (to_tsvector('simple', coalesce(extracted_text, '')))
  STORED;

CREATE INDEX IF NOT EXISTS gazette_pages_search_idx
  ON gazette_pages USING gin (search_vector);
CREATE INDEX IF NOT EXISTS gazette_pages_document_page_idx
  ON gazette_pages (document_id, page_number);

CREATE TABLE IF NOT EXISTS ingestion_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trigger_type text NOT NULL DEFAULT 'manual',
  status text NOT NULL DEFAULT 'queued',
  started_at timestamptz,
  finished_at timestamptz,
  cursor_page integer NOT NULL DEFAULT 1,
  records_seen integer NOT NULL DEFAULT 0,
  records_inserted integer NOT NULL DEFAULT 0,
  records_updated integer NOT NULL DEFAULT 0,
  records_failed integer NOT NULL DEFAULT 0,
  error_summary text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ingestion_runs_status CHECK (
    status IN ('queued', 'running', 'completed', 'partial', 'failed', 'cancelled')
  ),
  CONSTRAINT ingestion_runs_trigger CHECK (
    trigger_type IN ('manual', 'cron', 'backfill', 'recovery')
  ),
  CONSTRAINT ingestion_runs_cursor CHECK (cursor_page > 0),
  CONSTRAINT ingestion_runs_counts CHECK (
    records_seen >= 0 AND records_inserted >= 0 AND
    records_updated >= 0 AND records_failed >= 0
  )
);

CREATE INDEX IF NOT EXISTS ingestion_runs_created_idx
  ON ingestion_runs (created_at DESC);

-- Only one active run may exist at a time. The unique partial index makes
-- run creation safe even when two scheduled invocations arrive together.
CREATE UNIQUE INDEX IF NOT EXISTS ingestion_runs_one_active_idx
  ON ingestion_runs ((true))
  WHERE status IN ('queued', 'running');

CREATE TABLE IF NOT EXISTS ingestion_run_records (
  run_id uuid NOT NULL REFERENCES ingestion_runs(id) ON DELETE CASCADE,
  identity_key text NOT NULL,
  status text NOT NULL,
  attempts integer NOT NULL DEFAULT 1,
  error_message text,
  processed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (run_id, identity_key),
  CONSTRAINT ingestion_run_records_status CHECK (
    status IN ('inserted', 'updated', 'unchanged', 'failed', 'skipped')
  ),
  CONSTRAINT ingestion_run_records_attempts CHECK (attempts > 0)
);

CREATE TABLE IF NOT EXISTS gazette_relations (
  id bigserial PRIMARY KEY,
  from_record_id uuid NOT NULL REFERENCES gazette_records(id) ON DELETE CASCADE,
  to_record_id uuid NOT NULL REFERENCES gazette_records(id) ON DELETE CASCADE,
  relationship_type text NOT NULL,
  evidence_url text NOT NULL,
  evidence_note text,
  verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gazette_relations_not_self CHECK (from_record_id <> to_record_id),
  CONSTRAINT gazette_relations_type CHECK (
    relationship_type IN ('amends', 'amended_by', 'corrigendum_to', 'supersedes', 'superseded_by', 'related')
  ),
  UNIQUE (from_record_id, to_record_id, relationship_type)
);

CREATE INDEX IF NOT EXISTS gazette_relations_from_idx
  ON gazette_relations (from_record_id);
CREATE INDEX IF NOT EXISTS gazette_relations_to_idx
  ON gazette_relations (to_record_id);
