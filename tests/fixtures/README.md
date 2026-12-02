# Gazette portal fixtures

The HTML fragments in this directory preserve the six-column results table from the official Sikkim Government Gazette portal. The surrounding portal layout, navigation, scripts and unrelated page content are intentionally omitted.

## Live Excise captures

Captured on 2 December 2026 from:

`https://www.sikkim.gov.in/mygovernment/gazettes?SDate=&deptId=26&ClassificationID=0&SearchTerm=&PageNo={page}`

| Fixture | Portal page | Rows | First Gazette No. | Last Gazette No. | Purpose |
|---|---:|---:|---:|---:|---|
| `gazette-excise-page-1.html` | 1 | 10 | 347 | 160 | Reproduces the Excise listing whose linked PDF is under review |
| `gazette-excise-page-2.html` | 2 | 10 | 160 | 476 | Preserves duplicate Gazette No. 455 rows as separate listings |
| `gazette-excise-page-3.html` | 3 | 10 | 472 | 468 | Checks continuation across later records |
| `gazette-excise-page-20.html` | 20 | 1 | 513 | 513 | Checks short final-page behavior |

These are point-in-time parser fixtures, not a claim that page numbers or contents remain static. Live portal changes should be captured separately and should not cause fixture content to be silently overwritten.

## Additional live captures

Also captured on 2 December 2026:

| Fixture | Official query | Rows | Purpose |
|---|---|---:|---|
| `gazette-home-page-1.html` | Home Department (`deptId=58`), page 1 | 10 | Verifies a second department's row metadata and PDF URLs |
| `gazette-state-acts-page-1.html` | State Acts/Ordinance (`ClassificationID=11`), page 1 | 10 | Verifies records across multiple departments under one classification |
| `gazette-no-records.html` | Empty Excise page/no-match search | 0 | Preserves the portal's “Oops! No Record found” response shape rather than assuming an empty table |

The Excise page-21 request and a no-match keyword search both returned the no-record page on this capture date.

## Malformed markup fixture

`gazette-malformed-rows.html` is a purpose-built parser edge-case fixture. It contains a short row, an unsafe external PDF URL, a blank row, a malformed percent-encoded URL, and one relative official Gazette link. It is not a copy of a portal response; it tests defensive behavior if upstream HTML changes or contains unexpected values.

| `gazette-date-filtered-home.html` | `SDate=27 Nov 2026`, Home Department (`deptId=58`), page 1 | 1 | Verifies the exact date + department filter combination |
