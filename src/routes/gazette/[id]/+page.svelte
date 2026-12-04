<script lang="ts">
  import type { PageData } from "./$types";
  import { safeArchiveEvidenceUrl } from "#lib/archive-search.js";
  import { buildGazetteCitation } from "#lib/gazette-citation.js";
  import GazetteSectionHeader from "#lib/components/GazetteSectionHeader.svelte";
  import GazetteSectionFooter from "#lib/components/GazetteSectionFooter.svelte";

  let { data }: { data: PageData } = $props();
  let citationStatus = $state("");

  function pageText(value: string) {
    return value.length > 2400 ? value.slice(0, 2400).trimEnd() + " …" : value;
  }

  function pageTextRemainder(value: string) {
    return value.length > 2400 ? value.slice(2400).trimStart() : "";
  }

  function citation(
    record: NonNullable<PageData["record"]>,
    pageNumber?: number,
    sourcePdfUrl = record.sourcePdfUrl,
  ) {
    return buildGazetteCitation(
      {
        title: record.title,
        gazetteNumber: record.gazetteNumber,
        date: record.listedDateDisplay,
        department: record.department,
        pdfUrl: sourcePdfUrl,
      },
      pageNumber,
    );
  }

  async function copyCitation(pageNumber?: number, sourcePdfUrl?: string) {
    if (!data.record) return;
    try {
      await navigator.clipboard.writeText(
        citation(data.record, pageNumber, sourcePdfUrl),
      );
      citationStatus = pageNumber
        ? "Page-specific citation copied."
        : "Gazette citation copied.";
    } catch {
      citationStatus = "Clipboard access is unavailable in this browser.";
    }
  }
</script>

<svelte:head>
  <title>
    {data.record?.title
      ? data.record.title + " — Gazette Desk"
      : "Gazette record — Gazette Desk"}
  </title>
  <meta name="robots" content="noindex,follow" />
</svelte:head>

<div class="min-h-screen bg-[var(--page)] text-[var(--ink)]">
  <a
    class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--surface)] focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-[var(--ink)] focus:shadow-lg"
    href="#main-content">Skip to main content</a
  >
  <GazetteSectionHeader sectionLabel="GAZETTE RECORD" active="record" />

  <main
    id="main-content"
    tabindex="-1"
    class="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10"
  >
    {#if data.archiveUnavailable}
      <section
        class="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6"
        role="status"
      >
        <h1 class="text-xl font-semibold">Indexed record unavailable</h1>
        <p class="mt-2 max-w-2xl text-sm leading-6 text-[var(--ink-secondary)]">
          {data.error}
        </p>
        <a
          href="/"
          class="mt-4 inline-flex text-sm font-semibold text-[var(--accent)] no-underline hover:underline"
          >Search the official Gazette portal →</a
        >
      </section>
    {:else if data.record}
      <div class="mb-7">
        <nav aria-label="Breadcrumb">
          <ol class="flex flex-wrap items-center gap-2 text-xs">
            <li>
              <a
                href="/archive"
                class="inline-flex min-h-10 items-center rounded-lg px-3 font-semibold text-[var(--accent)] no-underline transition hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >Indexed archive</a
              >
            </li>
            <li aria-hidden="true" class="text-[var(--ink-muted)]">/</li>
            <li
              aria-current="page"
              class="px-1 font-medium text-[var(--ink-muted)]"
            >
              Gazette record
            </li>
          </ol>
        </nav>
        <p
          class="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--accent)]"
        >
          Gazette detail record
        </p>
        <h1
          class="mt-2 break-words text-3xl font-semibold leading-tight tracking-tight sm:text-4xl"
        >
          {data.record.title}
        </h1>
        <p class="mt-3 text-sm text-[var(--ink-secondary)]">
          Gazette {data.record.gazetteNumber || "number not listed"}
          {#if data.record.listedDateDisplay}
            · {data.record.listedDateDisplay}{/if}
        </p>
      </div>

      <section
        class="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-sm sm:p-6"
      >
        <h2 class="text-sm font-semibold">Gazette details</h2>
        <dl class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div class="rounded-xl bg-[var(--page)] p-3">
            <dt
              class="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]"
            >
              Department
            </dt>
            <dd class="mt-1 text-sm text-[var(--ink)]">
              {data.record.department || "Not listed"}
            </dd>
          </div>
          <div class="rounded-xl bg-[var(--page)] p-3">
            <dt
              class="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]"
            >
              Classification
            </dt>
            <dd class="mt-1 text-sm text-[var(--ink)]">
              {data.record.classification || "Not listed"}
            </dd>
          </div>
          <div class="rounded-xl bg-[var(--page)] p-3">
            <dt
              class="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]"
            >
              Date listed on official portal
            </dt>
            <dd class="mt-1 text-sm text-[var(--ink)]">
              {data.record.listedDateDisplay || "Not listed"}
            </dd>
          </div>
          <div class="rounded-xl bg-[var(--page)] p-3">
            <dt
              class="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]"
            >
              Last verified
            </dt>
            <dd class="mt-1 text-sm text-[var(--ink)]">
              {data.record.lastVerifiedAt
                ? new Date(data.record.lastVerifiedAt).toLocaleString("en-IN")
                : "Not recorded"}
            </dd>
          </div>
        </dl>
        <div
          class="mt-5 flex flex-wrap gap-3 border-t border-[var(--line)] pt-4"
        >
          <a
            href={data.record.sourcePdfUrl}
            target="_blank"
            rel="noreferrer"
            class="inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-contrast)] no-underline transition hover:brightness-110"
            >Open original Gazette PDF ↗</a
          >
          <a
            href={data.record.sourceUrl}
            target="_blank"
            rel="noreferrer"
            class="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--line)] px-4 text-xs font-semibold text-[var(--ink-secondary)] no-underline transition hover:bg-[var(--surface-soft)]"
            >Official listing ↗</a
          >
          <button
            type="button"
            onclick={() => copyCitation()}
            class="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--line)] px-4 text-xs font-semibold text-[var(--ink-secondary)] transition hover:bg-[var(--surface-soft)]"
            >Copy citation</button
          >
        </div>
        {#if citationStatus}
          <p
            class="mt-3 text-xs text-[var(--ink-secondary)]"
            role="status"
            aria-live="polite"
          >
            {citationStatus}
          </p>
        {/if}
        <p class="mt-4 text-[11px] leading-5 text-[var(--ink-muted)]">
          The official Gazette PDF is the authoritative source. Portal metadata
          and extracted text are indexing aids; check the document itself before
          relying on a field or citation.
        </p>
      </section>

      <section class="mt-7" aria-labelledby="extracted-pages-heading">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="extracted-pages-heading" class="text-lg font-semibold">
              Page-linked extracted text
            </h2>
            <p class="mt-1 text-xs text-[var(--ink-muted)]">
              {data.pages.length} indexed page entries across {data.documents
                .length}
              linked source {data.documents.length === 1 ? "PDF" : "PDFs"}
            </p>
          </div>
        </div>
        {#if data.documents.length === 0}
          <p
            class="mt-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 text-sm text-[var(--ink-secondary)]"
          >
            No linked source PDF text has been indexed for this Gazette yet.
            Open the original PDF to inspect its contents.
          </p>
        {:else}
          <div class="mt-4 space-y-4">
            {#each data.documents as document, documentIndex}
              <section
                class="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
                aria-labelledby={"source-document-" + document.documentId}
              >
                <header
                  class="flex flex-col gap-2 border-b border-[var(--line)] bg-[var(--page)] p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div class="min-w-0">
                    <h3
                      id={"source-document-" + document.documentId}
                      class="text-sm font-semibold text-[var(--ink)]"
                    >
                      {document.relationshipType === "primary_pdf"
                        ? "Primary Gazette PDF"
                        : document.relationshipType.replaceAll("_", " ")}
                    </h3>
                    <p
                      class="mt-1 break-all text-[10px] leading-5 text-[var(--ink-muted)]"
                    >
                      Source document {documentIndex + 1} · {document.pages
                        .length}
                      indexed {document.pages.length === 1 ? "page" : "pages"}
                    </p>
                    {#if document.evidenceNote}
                      <p
                        class="mt-1 text-xs leading-5 text-[var(--ink-secondary)]"
                      >
                        {document.evidenceNote}
                      </p>
                    {/if}
                  </div>
                  <a
                    href={document.sourcePdfUrl}
                    target="_blank"
                    rel="noreferrer"
                    class="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] px-3 text-xs font-semibold text-[var(--accent)] no-underline hover:bg-[var(--accent-soft)]"
                    >Open this source PDF ↗</a
                  >
                </header>
                {#if document.pages.length === 0}
                  <p class="p-4 text-xs leading-5 text-[var(--ink-muted)]">
                    No extracted page text is available for this source PDF yet.
                    Use the original document to verify its contents.
                  </p>
                {:else}
                  <div class="space-y-3 p-3 sm:p-4">
                    {#each document.pages as page}
                      <article
                        class="rounded-xl border border-[var(--line)] p-4 sm:p-5"
                        aria-labelledby={"extracted-page-" +
                          document.documentId +
                          "-" +
                          page.pageNumber}
                      >
                        <div
                          class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
                        >
                          <div class="min-w-0">
                            <h4
                              id={"extracted-page-" +
                                document.documentId +
                                "-" +
                                page.pageNumber}
                              class="text-sm font-semibold text-[var(--ink)]"
                            >
                              Page {page.pageNumber}
                            </h4>
                            <div class="mt-2 flex flex-wrap items-center gap-2">
                              <span
                                class="rounded-full bg-[var(--surface-soft)] px-2.5 py-1 text-[10px] font-medium text-[var(--ink-muted)]"
                              >
                                {page.extractionMethod === "ocr"
                                  ? "OCR text"
                                  : "PDF text"}
                              </span>
                              {#if page.ocrConfidence !== null && page.ocrConfidence !== undefined}
                                <span
                                  class="text-[10px] tabular-nums text-[var(--ink-muted)]"
                                >
                                  {Math.round(Number(page.ocrConfidence))}% OCR
                                  confidence
                                </span>
                              {/if}
                            </div>
                          </div>
                          <div class="flex flex-wrap gap-2">
                            <a
                              href={page.sourcePdfUrl +
                                "#page=" +
                                page.pageNumber}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={"Open source document " +
                                (documentIndex + 1) +
                                " at page " +
                                page.pageNumber}
                              class="inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-semibold text-[var(--accent)] no-underline transition hover:bg-[var(--accent-soft)] hover:underline"
                              >Open source page ↗</a
                            >
                            <button
                              type="button"
                              onclick={() =>
                                copyCitation(
                                  page.pageNumber,
                                  page.sourcePdfUrl,
                                )}
                              class="inline-flex min-h-10 items-center rounded-lg border border-[var(--line)] px-3 text-xs font-semibold text-[var(--ink-secondary)] transition hover:bg-[var(--surface-soft)] hover:text-[var(--accent)]"
                              >Copy page citation</button
                            >
                          </div>
                        </div>
                        <p
                          class="mt-4 max-w-4xl whitespace-pre-wrap break-words text-sm leading-7 text-[var(--ink-secondary)]"
                        >
                          {pageText(page.extractedText)}
                        </p>
                        {#if page.extractedText.length > 2400}
                          <details
                            class="mt-3 rounded-lg border border-[var(--line)] bg-[var(--page)] px-3 py-2"
                          >
                            <summary
                              class="min-h-9 cursor-pointer py-2 text-xs font-semibold text-[var(--accent)] marker:text-[var(--accent)]"
                            >
                              Continue reading extracted text
                            </summary>
                            <p
                              class="whitespace-pre-wrap break-words pb-2 text-sm leading-7 text-[var(--ink-secondary)]"
                            >
                              {pageTextRemainder(page.extractedText)}
                            </p>
                            <p
                              class="border-t border-[var(--line)] pt-2 text-[10px] leading-5 text-[var(--ink-muted)]"
                            >
                              Extracted text is a search aid. Verify the
                              wording, punctuation and page layout against the
                              original Gazette PDF.
                            </p>
                          </details>
                        {/if}
                      </article>
                    {/each}
                  </div>
                {/if}
              </section>
            {/each}
          </div>
        {/if}
      </section>

      <section class="mt-7" aria-labelledby="related-records-heading">
        <h2 id="related-records-heading" class="text-lg font-semibold">
          Related Gazette records
        </h2>
        <p class="mt-1 max-w-3xl text-xs leading-5 text-[var(--ink-muted)]">
          These links come from recorded Gazette relationship evidence. They are
          not inferred from similar titles or search terms.
        </p>
        {#if data.relationships.length === 0}
          <p
            class="mt-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 text-xs leading-5 text-[var(--ink-muted)]"
          >
            No evidenced amendment, corrigendum or related-record links have
            been indexed for this Gazette.
          </p>
        {:else}
          <div class="mt-3 space-y-2">
            {#each data.relationships as relation}
              <article
                class="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4"
                aria-label={relation.relationshipType.replaceAll("_", " ") +
                  (relation.verified
                    ? ", verified relationship"
                    : ", unverified suggestion")}
              >
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <h3
                    class="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]"
                  >
                    {relation.relationshipType.replaceAll("_", " ")}
                  </h3>
                  <span
                    class="rounded-full border border-[var(--line)] px-2.5 py-1 text-[10px] font-medium text-[var(--ink-muted)]"
                  >
                    {relation.verified
                      ? "Verified relationship"
                      : "Unverified suggestion"}
                  </span>
                </div>
                {#if relation.relatedRecord}
                  <a
                    href={"/gazette/" + relation.relatedRecord.id}
                    class="mt-1 block text-sm font-semibold text-[var(--accent)] no-underline hover:underline"
                  >
                    {relation.relatedRecord.title}
                  </a>
                  <p class="mt-1 text-xs text-[var(--ink-muted)]">
                    Gazette {relation.relatedRecord.gazetteNumber ||
                      "number not listed"}
                    {#if relation.relatedRecord.listedDateDisplay}
                      · {relation.relatedRecord.listedDateDisplay}{/if}
                  </p>
                {:else}
                  <p class="mt-1 text-xs text-[var(--ink-secondary)]">
                    Related record is not present in the current index.
                  </p>
                {/if}
                {#if relation.evidenceNote}
                  <p class="mt-2 text-xs leading-5 text-[var(--ink-secondary)]">
                    {relation.evidenceNote}
                  </p>
                {/if}
                {#if safeArchiveEvidenceUrl(relation.evidenceUrl)}
                  <a
                    href={safeArchiveEvidenceUrl(relation.evidenceUrl) ??
                      undefined}
                    target="_blank"
                    rel="noreferrer"
                    class="mt-2 inline-flex text-[10px] font-semibold text-[var(--ink-muted)] underline underline-offset-4"
                    >Relationship evidence ↗</a
                  >
                {:else}
                  <p class="mt-2 text-[10px] text-[var(--ink-muted)]">
                    Evidence link unavailable because it is not a valid HTTPS
                    URL.
                  </p>
                {/if}
              </article>
            {/each}
          </div>
        {/if}
      </section>
    {:else}
      <p
        class="rounded-xl border border-[var(--line)] p-5 text-sm"
        role="alert"
      >
        This Gazette record is unavailable.
      </p>
    {/if}
  </main>
  <GazetteSectionFooter />
</div>
