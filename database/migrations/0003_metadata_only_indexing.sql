-- Remove PDF page-text and extraction queue storage.
-- Gazette metadata, official PDF URLs, SHA-256 fingerprints and file sizes remain.
DROP TABLE IF EXISTS document_text_extractions;
DROP TABLE IF EXISTS gazette_pages;
