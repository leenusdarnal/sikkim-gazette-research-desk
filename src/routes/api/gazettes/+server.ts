import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { departments, classifications } from '#lib/gazette-options.ts';
import { normalizePortalDate, parseGazetteListing } from '#lib/gazette-parser.js';

const PORTAL = 'https://www.sikkim.gov.in/mygovernment/gazettes';
const ALLOWED_DEPARTMENTS = new Set<string>(departments.map((department) => department.id));
const ALLOWED_CLASSIFICATIONS = new Set<string>(classifications.map((classification) => classification.id));
const MAX_PAGE = 500;
const MAX_QUERY_LENGTH = 120;
const MAX_PORTAL_HTML_BYTES = 3_000_000;

function clean(value: string | null) {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

export const GET: RequestHandler = async ({ url, fetch }) => {
  const deptId = url.searchParams.get('deptId') ?? '0';
  const classificationId = url.searchParams.get('ClassificationID') ?? '0';
  const searchTerm = clean(url.searchParams.get('SearchTerm'));
  const rawDate = clean(url.searchParams.get('SDate'));
  const rawPageNo = url.searchParams.get('PageNo') ?? '1';
  const pageNo = Number(rawPageNo);

  if (!ALLOWED_DEPARTMENTS.has(deptId) || !ALLOWED_CLASSIFICATIONS.has(classificationId)) {
    return json({ error: 'Invalid department or classification filter.' }, { status: 400 });
  }

  if (
    searchTerm.length > MAX_QUERY_LENGTH ||
    !/^\d{1,3}$/.test(rawPageNo) ||
    !Number.isInteger(pageNo) ||
    pageNo < 1 ||
    pageNo > MAX_PAGE
  ) {
    return json({ error: 'Invalid search term or page number.' }, { status: 400 });
  }

  const normalizedDate = rawDate ? normalizePortalDate(rawDate) : '';
  if (normalizedDate === null) {
    return json({ error: 'Enter a valid date such as 27 Nov 2026.' }, { status: 400 });
  }

  const date = normalizedDate;
  const params = new URLSearchParams({
    SDate: date,
    deptId,
    ClassificationID: classificationId,
    SearchTerm: searchTerm,
    PageNo: String(pageNo)
  });

  try {
    const response = await fetch(PORTAL + '?' + params.toString(), {
      headers: {
        'User-Agent': 'GazetteDesk/1.0 (public Gazette research interface)',
        Accept: 'text/html,application/xhtml+xml'
      },
      credentials: 'omit',
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      return json({ error: 'The official Gazette portal returned HTTP ' + response.status + '.' }, { status: 502 });
    }

    const contentLength = Number(response.headers.get('content-length') ?? '0');
    if (Number.isFinite(contentLength) && contentLength > MAX_PORTAL_HTML_BYTES) {
      return json({ error: 'The official Gazette portal response was unexpectedly large.' }, { status: 502 });
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (contentType && !/text\/html|application\/xhtml\+xml/i.test(contentType)) {
      return json({ error: 'The official Gazette portal returned an unexpected response format.' }, { status: 502 });
    }

    const html = await response.text();
    if (new TextEncoder().encode(html).byteLength > MAX_PORTAL_HTML_BYTES) {
      return json({ error: 'The official Gazette portal response was unexpectedly large.' }, { status: 502 });
    }

    const parsed = parseGazetteListing(html);
    return json({
      records: parsed.records,
      page: pageNo,
      hasNextPage: parsed.hasNextPage,
      source: PORTAL,
      fetchedAt: new Date().toISOString(),
      note: 'Portal listing information is for discovery. Verify each original Gazette PDF before relying on its contents.'
    }, {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300'
      }
    });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    const message = timedOut
      ? 'The official portal took too long to respond. Please try again.'
      : 'Could not connect to the official Gazette portal.';
    return json({ error: message }, { status: 502 });
  }
};
