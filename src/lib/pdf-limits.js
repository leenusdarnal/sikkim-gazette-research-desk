/**
 * Maximum size accepted by both the official PDF preview proxy and archive
 * content hashing. Keep these boundaries aligned to avoid hashing bytes that
 * the application itself would refuse to preview.
 */
export const MAX_PDF_BYTES = 25 * 1024 * 1024;
