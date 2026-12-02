// @ts-nocheck
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  normalizePortalDate,
  parseGazetteListing,
  safePdfUrl
} from '../src/lib/gazette-parser.js';

const pageOne = await readFile(new URL('./fixtures/gazette-page-1.html', import.meta.url), 'utf8');
const emptyPage = await readFile(new URL('./fixtures/gazette-empty.html', import.meta.url), 'utf8');

test('parses the official six-column Gazette table and preserves source metadata', () => {
  const result = parseGazetteListing(pageOne);

  assert.equal(result.records.length, 1);
  assert.deepEqual(result.records[0], {
    gazetteNumber: '384',
    title: 'The Water (Prevention and Control of Pollution) Amendment Act, 2024',
    classification: 'State Acts/Ordinance',
    department: 'Home Department',
    date: '27 Nov 2026',
    pdfUrl: 'https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf',
    sourceUrl: 'https://www.sikkim.gov.in/mygovernment/gazettes'
  });
  assert.equal(result.hasNextPage, false);
});

test('accepts both official Sikkim Gazette PDF hostnames and rejects lookalike hosts', () => {
  assert.equal(
    safePdfUrl('https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf'),
    'https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf'
  );
  assert.equal(
    safePdfUrl('https://www.sikkim.gov.in/uploads/Gazette/384_20261127.pdf'),
    'https://www.sikkim.gov.in/uploads/Gazette/384_20261127.pdf'
  );
  assert.equal(safePdfUrl('https://sikkim.gov.in.evil.example/uploads/Gazette/a.pdf'), null);
  assert.equal(safePdfUrl('http://sikkim.gov.in/uploads/Gazette/a.pdf'), null);
  assert.equal(safePdfUrl('https://sikkim.gov.in/uploads/other/a.pdf'), null);
});

test('does not expose non-official PDF links from a Gazette row', () => {
  const html = pageOne.replace(
    'https://evil.example/file.pdf',
    'https://evil.example/file.pdf'
  );
  const result = parseGazetteListing(html);
  assert.equal(result.records.some((record) => record.pdfUrl.includes('evil.example')), false);
});

test('normalizes ISO and portal dates without accepting impossible calendar dates', () => {
  assert.equal(normalizePortalDate('2026-11-27'), '27 Nov 2026');
  assert.equal(normalizePortalDate('27 Nov 2026'), '27 Nov 2026');
  assert.equal(normalizePortalDate('29 Feb 2024'), '29 Feb 2024');
  assert.equal(normalizePortalDate('30 Feb 2026'), null);
  assert.equal(normalizePortalDate('2026-02-30'), null);
  assert.equal(normalizePortalDate('27 Foo 2026'), null);
});

test('detects another page from a complete ten-record portal page', () => {
  const row = '<tr><th scope="row">100</th><td>Record title</td><td>General</td><td>Department</td><td>27 Nov 2026</td><td><a href="https://sikkim.gov.in/uploads/Gazette/100.pdf">PDF</a></td></tr>';
  const html = `<div id="DataGrid"><table><tbody>${row.repeat(10)}</tbody></table></div>`;
  assert.equal(parseGazetteListing(html).records.length, 10);
  assert.equal(parseGazetteListing(html).hasNextPage, true);
});

test('does not offer another page for a short or empty result set', () => {
  assert.equal(parseGazetteListing(emptyPage).hasNextPage, false);
  assert.equal(parseGazetteListing(pageOne).hasNextPage, false);
});

import { validateGazetteQuery } from '../src/lib/gazette-query.js';

test('normalizes valid search parameters before the portal request', () => {
  const params = new URLSearchParams({
    deptId: '77',
    ClassificationID: '11',
    SearchTerm: '  appointment   order ',
    SDate: '2026-11-27',
    PageNo: '3'
  });
  assert.deepEqual(
    validateGazetteQuery(params, ['0', '77'], ['0', '11']),
    {
      ok: true,
      deptId: '77',
      classificationId: '11',
      searchTerm: 'appointment order',
      date: '27 Nov 2026',
      page: 3
    }
  );
});

test('rejects unknown department and classification identifiers', () => {
  const unknownDepartment = validateGazetteQuery(
    new URLSearchParams({ deptId: '999' }), ['0', '77'], ['0', '11']
  );
  assert.equal(unknownDepartment.ok, false);
  assert.equal(unknownDepartment.status, 400);

  const unknownClassification = validateGazetteQuery(
    new URLSearchParams({ ClassificationID: '999' }), ['0', '77'], ['0', '11']
  );
  assert.equal(unknownClassification.ok, false);
  assert.equal(unknownClassification.status, 400);
});

test('rejects invalid, out-of-range, fractional and excessive page numbers', () => {
  for (const page of ['0', '-1', '1.5', '501', '1x', '']) {
    const result = validateGazetteQuery(
      new URLSearchParams({ PageNo: page }), ['0'], ['0']
    );
    assert.equal(result.ok, false, 'PageNo=' + page);
  }
});

test('rejects oversized search terms and impossible dates', () => {
  const oversized = validateGazetteQuery(
    new URLSearchParams({ SearchTerm: 'x'.repeat(121) }), ['0'], ['0']
  );
  assert.equal(oversized.ok, false);
  assert.equal(oversized.message, 'Search term must be 120 characters or fewer.');

  const invalidDate = validateGazetteQuery(
    new URLSearchParams({ SDate: '2026-02-30' }), ['0'], ['0']
  );
  assert.equal(invalidDate.ok, false);
  assert.equal(invalidDate.message, 'Enter a valid date such as 27 Nov 2026.');
});

test('defaults missing search parameters to the first unfiltered page', () => {
  assert.deepEqual(
    validateGazetteQuery(new URLSearchParams(), ['0'], ['0']),
    {
      ok: true,
      deptId: '0',
      classificationId: '0',
      searchTerm: '',
      date: '',
      page: 1
    }
  );
});
