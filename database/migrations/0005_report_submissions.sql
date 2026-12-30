-- Private, user-submitted Gazette Desk problem reports.
CREATE TABLE IF NOT EXISTS report_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  description text NOT NULL,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT report_submissions_category CHECK (
    category IN ('pdf-loading', 'pdf-rendering', 'pdf-reader', 'metadata', 'search', 'filters', 'interface', 'performance', 'other')
  ),
  CONSTRAINT report_submissions_description_length CHECK (length(description) BETWEEN 10 AND 4000),
  CONSTRAINT report_submissions_status CHECK (status IN ('new', 'reviewing', 'resolved', 'duplicate', 'spam'))
);
CREATE INDEX IF NOT EXISTS report_submissions_status_created_idx ON report_submissions (status, created_at DESC);
