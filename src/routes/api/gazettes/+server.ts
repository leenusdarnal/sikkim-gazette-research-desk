import { json } from '@sveltejs/kit';
import { load } from 'cheerio';
import type { RequestHandler } from './$types';
import { departments, classifications } from '#lib/gazette-options.ts';

const PORTAL = 'https://www.sikkim.gov.in/mygovernment/gazettes';
const PDF_ORIGIN = 'https://www.sikkim.gov.in';
const ALLOWED_DEPARTMENTS = new Set<string>(departments.map((department) => department.id));
const ALLOWED_CLASSIFICATIONS = new Set<string>(classifications.map((classification) => classification.id));

function clean(value: string | undefined) {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function isSupportedPortalDate(value: string) {
  if (/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }
  const match = value.match(/^(\\d{1,2})\\s+([A-Za-z]{3,9})\\s+(\\d{4})$/);
  if (!match) return false;
  const date = new Date(`${match[2]} ${match[1]}, ${match[3]} UTC`);
  return !Number.isNaN(date.getTime()) &&
    date.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long' }).toLowerCase().startsWith(match[2].slice(0, 3).toLowerCase());
}

function safePdfUrl(href: string) {
  try {
    const url = new URL(href, PDF_ORIGIN);
    if (url.protocol !== 'https:' || url.hostname !== 'www.sikkim.gov.in') return null;
    if (!/^\/uploads\/Gazette\//i.test(url.pathname) || !/\.pdf$/i.test(url.pathname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export const GET: RequestHandler = async ({ url, fetch }) => {
  const deptId = url.searchParams.get('deptId') ?? '0';
  const classificationId = url.searchParams.get('ClassificationID') ?? '0';
  const searchTerm = clean(url.searchParams.get('SearchTerm') ?? '');
  const date = url.searchParams.get('SDate') ?? '';
  const pageNo = Number.parseInt(url.searchParams.get('PageNo') ?? '1', 10);

  if (!ALLOWED_DEPARTMENTS.has(deptId) || !ALLOWED_CLASSIFICATIONS.has(classificationId)) {
    return json({ error: 'Invalid department or classification filter.' }, { status: 400 });
  }
  if (searchTerm.length > 120 || !Number.isInteger(pageNo) || pageNo < 1 || pageNo > 500) {
    return json({ error: 'Invalid search term or page number.' }, { status: 400 });
  }
  if (date && !isSupportedPortalDate(date)) {
    return json({ error: 'Enter a date such as 27 Nov 2026.' }, { status: 400 });
  }

  const params = new URLSearchParams({
    SDate: date,
    deptId,
    ClassificationID: classificationId,
    SearchTerm: searchTerm,
    PageNo: String(pageNo)
  });

  try {
    const response = await fetch(`${PORTAL}?${params.toString()}`, {
      headers: { 'User-Agent': 'GazetteDesk/0.2 (public Gazette research interface)', Accept: 'text/html' },
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) {
      return json({ error: `The official Gazette portal returned HTTP ${response.status}.` }, { status: 502 });
    }

    const html = await response.text();
    const $ = load(html);
    const records: Array<{
      title: string;
      gazetteNumber: string;
      date: string;
      department: string;
      classification: string;
      pdfUrl: string;
      sourceUrl: string;
    }> = [];

    $('#DataGrid tbody tr').each((_, row) => {
      const cells = $(row).find('th, td');
      if (cells.length < 6) return;

      const values = cells.toArray().map((cell) => clean($(cell).text()));
      const pdfHref = $(cells[5]).find('a[href]').first().attr('href')
        ?? $(row).find('a[href]').toArray().map((link) => $(link).attr('href') ?? '').find((href) => /\.pdf(?:$|\?)/i.test(href));
      if (!pdfHref) return;

      const pdfUrl = safePdfUrl(pdfHref);
      if (!pdfUrl) return;

      const [gazetteNumber, title, classification, department, recordDate] = values;
      if (!gazetteNumber && !title) return;

      records.push({
        title: title || 'Title not listed',
        gazetteNumber,
        date: recordDate,
        department,
        classification,
        pdfUrl,
        sourceUrl: PORTAL
      });
    });

    const pageLinks = $('a[href*="PageNo"]').toArray().map((link) => {
      const href = $(link).attr('href') ?? '';
      const match = href.match(/[?&]PageNo=(\d+)/i);
      return match ? Number(match[1]) : 0;
    }).filter((value) => Number.isInteger(value) && value > 0);
    const totalPages = Math.max(pageNo, ...pageLinks, 1);

    return json({
      records,
      page: pageNo,
      totalPages,
      source: PORTAL,
      fetchedAt: new Date().toISOString(),
      note: 'Portal listing metadata only. Verify each Gazette PDF before relying on its contents.'
    }, {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300'
      }
    });
  } catch (error) {
    const message = error instanceof Error && error.name === 'TimeoutError'
      ? 'The official portal took too long to respond. Please try again.'
      : 'Could not connect to the official Gazette portal.';
    return json({ error: message }, { status: 502 });
  }
};
