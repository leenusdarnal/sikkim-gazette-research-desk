-- Gazette Desk text extraction state, migration 0002.
-- Additive migration: preserves source PDF records and previously archived files.

CREATE TABLE IF NOT EXISTS document_text_extractions (
  document_id uuid PRIMARY KEY
    REFERENCES source_documents(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  page_count integer,
  next_page integer NOT NULL DEFAULT 1,
  pages_extracted integer NOT NULL DEFAULT 0,
  characters_extracted integer NOT NULL DEFAULT 0,
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT document_text_extractions_status CHECK (
    status IN ('pending', 'processing', 'completed', 'needs_ocr', 'truncated')
  ),
  CONSTRAINT document_text_extractions_page_count CHECK (
    page_count IS NULL OR page_count >= 1
  ),
  CONSTRAINT document_text_extractions_next_page CHECK (next_page >= 1),
  CONSTRAINT document_text_extractions_pages CHECK (pages_extracted >= 0),
  CONSTRAINT document_text_extractions_characters CHECK (characters_extracted >= 0)
);

CREATE INDEX IF NOT EXISTS document_text_extractions_queue_idx
  ON document_text_extractions (status, updated_at);

-- Existing archived documents must enter the new extraction queue too.
INSERT INTO document_text_extractions (document_id)
SELECT id FROM source_documents
ON CONFLICT (document_id) DO NOTHING;
