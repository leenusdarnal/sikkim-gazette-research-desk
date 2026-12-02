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
