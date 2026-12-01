import { json } from '@sveltejs/kit';
import { load } from 'cheerio';
import type { RequestHandler } from './$types';

const PORTAL = 'https://www.sikkim.gov.in/mygovernment/gazettes';
const PDF_ORIGIN = 'https://www.sikkim.gov.in';
const ALLOWED_DEPARTMENTS = new Set(['0', '26']);
const ALLOWED_CLASSIFICATIONS = new Set(['0', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23']);

function clean(value: string | undefined) {
  return (value ?? '').replace(/\s+/g, ' ').trim();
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
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return json({ error: 'Date must use YYYY-MM-DD format.' }, { status: 400 });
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
      headers: { 'User-Agent': 'GazetteDesk/0.1 (public Gazette research interface)', Accept: 'text/html' },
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

    $('tr').each((_, row) => {
      const cells = $(row).find('td');
      const links = $(row).find('a[href]');
      const pdfLink = links.toArray().map((link) => $(link).attr('href') ?? '').find((href) => /\.pdf(?:$|\?)/i.test(href));
      if (!pdfLink || cells.length === 0) return;

      const values = cells.toArray().map((cell) => clean($(cell).text()));
      const title = values.filter(Boolean).join(' · ');
      const pdfUrl = new URL(pdfLink, PDF_ORIGIN).toString();
      if (!pdfUrl.startsWith(PDF_ORIGIN + '/')) return;

      const dateMatch = title.match(/\b\d{1,2}[/-]\d{1,2}[/-]\d{4}\b|\b\d{1,2}\s+[A-Za-z]+\s+\d{4}\b/);
      const numberMatch = title.match(/(?:gazette\s*(?:no\.?|number)?\s*[:#-]?\s*)([\w/-]+)/i) ?? title.match(/\b(\d{1,4})\b/);
      records.push({
        title: title || 'Gazette record',
        gazetteNumber: numberMatch?.[1] ?? '',
        date: dateMatch?.[0] ?? '',
        department: values.find((value) => /department|secretariat|office/i.test(value)) ?? '',
        classification: '',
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
      note: 'Portal metadata only. Verify each Gazette PDF before relying on its contents.'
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
