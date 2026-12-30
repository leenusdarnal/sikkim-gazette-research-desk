<script lang="ts">
  import { onMount, onDestroy, tick } from "svelte";
  import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
  import { compareGazetteMetadata } from "#lib/gazette-metadata.js";
  import { getPdfViewportScale } from "#lib/pdf-fit-scale.js";
  import { disposePdfViewerResources } from "#lib/pdf-viewer-lifecycle.js";
  import { cancelAndSettlePdfRender } from "#lib/pdf-render-lifecycle.js";
  import {
    joinPdfTextItems,
    MAX_PDF_PAGE_TEXT_CHARACTERS,
    MAX_PDF_TEXT_CHARACTERS,
    MAX_PDF_TEXT_PAGES,
  } from "#lib/pdf-text-limits.js";
  import { buildGazetteCitation } from "#lib/gazette-citation.js";
  import {
    findPdfTextMatches,
    splitPdfMatchExcerpt,
  } from "#lib/pdf-text-search.js";
  import {
    getFocusTrapDestination,
    isViewerPageShortcutTarget,
  } from "#lib/viewer-keyboard.js";

  type GazetteRecord = {
    title: string;
    gazetteNumber: string;
    date: string;
    department: string;
    classification: string;
    pdfUrl: string;
    sourceUrl: string;
  };

  type ExtractedPage = { page: number; text: string };

  let { record, onClose }: { record: GazetteRecord; onClose: () => void } =
    $props();
  let canvas = $state<HTMLCanvasElement | undefined>(undefined);
  let pageFrame = $state<HTMLDivElement | undefined>(undefined);
  let resizeObserver: ResizeObserver | undefined;
  let loading = $state(true);
  let error = $state("");
  let pageNumber = $state(1);
  let pageCount = $state(0);
  let zoom = $state(1.15);
  const MIN_ZOOM = 0.6;
  const MAX_ZOOM = 2.4;
  const ZOOM_STEP = 0.15;
  let extracting = $state(false);
  let extracted = $state(false);
  let extractedPages = $state<ExtractedPage[]>([]);
  let extractionWarning = $state("");
  let metadataCheck = $state<ReturnType<typeof compareGazetteMetadata> | null>(
    null,
  );
  let checkingMetadata = $state(false);
  let findTerm = $state("");
  let copyMessage = $state("");
  let pdfDocument = $state<any>(null);
  let renderTask = $state<any>(null);
  let renderRequestId = 0;
  let destroyed = false;
  let closing = $state(false);
  let disposePromise: Promise<void> | null = null;
  let dialogElement: HTMLDivElement | undefined = $state(undefined);
  let previouslyFocusedElement: HTMLElement | null = null;

  const proxyUrl = $derived(
    "/api/pdf?url=" + encodeURIComponent(record.pdfUrl),
  );

  const matches = $derived(findPdfTextMatches(extractedPages, findTerm));

  async function renderPage() {
    const requestId = ++renderRequestId;
    const document = pdfDocument;
    const targetCanvas = canvas;
    if (!document || !targetCanvas || destroyed) return;

    // A new resize/page/zoom request supersedes the previous one. Keep the
    // task visible until its promise settles so concurrent requests all wait
    // for the same canvas to become available.
    const previousRenderTask = renderTask;
    if (previousRenderTask) {
      await cancelAndSettlePdfRender(previousRenderTask);
      if (renderTask === previousRenderTask) renderTask = null;
    }

    if (
      destroyed ||
      requestId !== renderRequestId ||
      document !== pdfDocument ||
      targetCanvas !== canvas
    ) {
      return;
    }

    const requestedPageNumber = pageNumber;
    const requestedZoom = zoom;
    let page: any;
    let nextRenderTask: any;
    let renderStarted = false;

    try {
      page = await document.getPage(requestedPageNumber);
      if (
        destroyed ||
        requestId !== renderRequestId ||
        document !== pdfDocument ||
        targetCanvas !== canvas
      ) {
        return;
      }

      const baseViewport = page.getViewport({ scale: 1 });
      const availableWidth = pageFrame?.clientWidth || window.innerWidth;
      const viewport = page.getViewport({
        scale: getPdfViewportScale(
          baseViewport.width,
          availableWidth,
          requestedZoom,
        ),
      });
      const outputScale = Math.min(window.devicePixelRatio || 1, 2);
      const context = targetCanvas.getContext("2d");
      if (!context)
        throw new Error("Canvas rendering is unavailable in this browser.");
      targetCanvas.width = Math.ceil(viewport.width * outputScale);
      targetCanvas.height = Math.ceil(viewport.height * outputScale);
      targetCanvas.style.width = viewport.width + "px";
      targetCanvas.style.height = "auto";

      nextRenderTask = page.render({
        canvasContext: context,
        viewport,
        transform:
          outputScale !== 1
            ? [outputScale, 0, 0, outputScale, 0, 0]
            : undefined,
      });
      renderTask = nextRenderTask;
      renderStarted = true;
      await nextRenderTask.promise;
    } catch (cause) {
      if (
        cause instanceof Error &&
        cause.name === "RenderingCancelledException"
      )
        return;
      if (destroyed || requestId !== renderRequestId) return;
      error =
        cause instanceof Error
          ? cause.message
          : "Unable to display this PDF page.";
    } finally {
      if (renderTask === nextRenderTask) renderTask = null;
      if (renderStarted) page?.cleanup();
    }
  }

  async function retryRender() {
    if (destroyed || !pdfDocument) return;
    error = "";
    await tick();
    if (!destroyed) await renderPage();
  }

  async function readPageText(
    number: number,
    maxCharacters = MAX_PDF_PAGE_TEXT_CHARACTERS,
  ): Promise<string> {
    const page = await pdfDocument.getPage(number);
    try {
      const content = await page.getTextContent();
      return joinPdfTextItems(content.items, maxCharacters);
    } finally {
      page.cleanup();
    }
  }

  async function checkFirstPageMetadata() {
    if (!pdfDocument || checkingMetadata || metadataCheck) return;
    checkingMetadata = true;
    try {
      const firstPageText = await readPageText(1);
      if (!destroyed) {
        metadataCheck = compareGazetteMetadata(record, firstPageText);
      }
    } catch {
      // Keep PDF viewing available if metadata extraction is not supported.
    } finally {
      checkingMetadata = false;
    }
  }

  async function extractText() {
    if (!pdfDocument || extracting || extracted) return;
    extracting = true;
    extractionWarning = "";
    const pages: ExtractedPage[] = [];
    let totalCharacters = 0;
    const maxPages = Math.min(pdfDocument.numPages, MAX_PDF_TEXT_PAGES);
    const warnings: string[] = [];
    try {
      for (let number = 1; number <= maxPages; number += 1) {
        if (destroyed) return;
        const remainingCharacters = Math.max(
          0,
          MAX_PDF_TEXT_CHARACTERS - totalCharacters,
        );
        const text = await readPageText(number, remainingCharacters + 1);
        const boundedText = text.slice(0, remainingCharacters);
        totalCharacters += boundedText.length;
        pages.push({ page: number, text: boundedText });
        if (
          boundedText.length < text.length ||
          (totalCharacters >= MAX_PDF_TEXT_CHARACTERS && number < maxPages)
        ) {
          warnings.push(
            boundedText.length < text.length
              ? "Text extraction stopped at the 1-million-character limit; the final page's text is partial."
              : "Text extraction reached the 1-million-character limit. Remaining pages were not searched to keep the browser responsive.",
          );
          break;
        }
      }
      if (pdfDocument.numPages > maxPages) {
        warnings.push(
          `This document has more than ${MAX_PDF_TEXT_PAGES} pages. Only the first ${MAX_PDF_TEXT_PAGES} pages were searched.`,
        );
      }
      extractedPages = pages;
      metadataCheck = compareGazetteMetadata(record, pages[0]?.text ?? "");
      extracted = true;
      if (totalCharacters < 120) {
        warnings.push(
          "Very little selectable text was found. This may be a scanned document; compare its printed heading manually in the visible PDF.",
        );
      }
      extractionWarning = warnings.join(" ");
    } catch (cause) {
      extractionWarning =
        cause instanceof Error
          ? cause.message
          : "Text extraction could not be completed.";
    } finally {
      extracting = false;
    }
  }

  function changeZoom(next: number) {
    zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(next.toFixed(2))));
    void renderPage();
  }

  function goToPage(next: number) {
    if (!pageCount) return;
    const requestedPage = Number.isFinite(next) ? Math.round(next) : 1;
    pageNumber = Math.min(pageCount, Math.max(1, requestedPage));
    void renderPage();
  }

  function handleDialogKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      void closeViewer();
      return;
    }

    if (event.key === "Tab") {
      const focusable = dialogElement?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      const destination = getFocusTrapDestination(
        Array.from(focusable ?? []),
        document.activeElement,
        event.shiftKey,
        dialogElement ?? null,
      );
      if (destination) {
        event.preventDefault();
        destination.focus();
      }
      return;
    }

    if (!isViewerPageShortcutTarget(event.target)) return;

    if (event.key === "ArrowRight" && pageNumber < pageCount) {
      event.preventDefault();
      goToPage(pageNumber + 1);
    }
    if (event.key === "ArrowLeft" && pageNumber > 1) {
      event.preventDefault();
      goToPage(pageNumber - 1);
    }
  }

  async function copyCitation(page?: number) {
    const citation = buildGazetteCitation(
      record,
      Number.isInteger(page) && page && page > 0 ? page : undefined,
    );
    try {
      await navigator.clipboard.writeText(citation);
      copyMessage = "Citation copied";
    } catch {
      copyMessage = "Clipboard permission is unavailable";
    }
  }

  onMount(async () => {
    previouslyFocusedElement =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialogElement
      ?.querySelector<HTMLElement>('[aria-label="Close document viewer"]')
      ?.focus();

    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const task = pdfjs.getDocument({
        url: proxyUrl,
        rangeChunkSize: 65536,
      });
      pdfDocument = await task.promise;
      if (destroyed) {
        await pdfDocument.destroy();
        return;
      }
      pageCount = pdfDocument.numPages;
      loading = false;
      // Wait for Svelte to mount the canvas and its responsive page frame.
      await tick();
      if (pageFrame && typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => {
          void renderPage();
        });
        resizeObserver.observe(pageFrame);
      }
      await renderPage();
      void checkFirstPageMetadata();
    } catch (cause) {
      if (destroyed) return;
      loading = false;
      error =
        cause instanceof Error
          ? cause.message
          : "Unable to open the official Gazette PDF.";
    }
  });

  function disposeResources() {
    if (!disposePromise) {
      const activeRenderTask = renderTask;
      const activeDocument = pdfDocument;
      renderTask = null;
      pdfDocument = null;
      disposePromise = disposePdfViewerResources(
        activeRenderTask,
        activeDocument,
      );
    }
    return disposePromise;
  }

  function restoreFocus() {
    if (!previouslyFocusedElement?.isConnected) return;
    try {
      previouslyFocusedElement.focus({ preventScroll: true });
    } catch {
      // Focus restoration is best-effort when the opener is no longer focusable.
    }
  }

  async function closeViewer() {
    if (closing) return;
    closing = true;
    destroyed = true;
    renderRequestId += 1;
    await disposeResources();
    onClose();
    await tick();
    restoreFocus();
  }

  onDestroy(() => {
    destroyed = true;
    renderRequestId += 1;
    resizeObserver?.disconnect();
    void disposeResources();
    if (!closing) restoreFocus();
  });
</script>

<div
  class="fixed inset-0 z-50 flex items-stretch justify-center bg-black/60 p-0 backdrop-blur-sm sm:p-4"
  role="presentation"
  onclick={(event) => {
    if (event.target === event.currentTarget) void closeViewer();
  }}
>
  <div
    bind:this={dialogElement}
    onkeydown={handleDialogKeydown}
    class="flex h-[100dvh] w-full max-w-[1500px] flex-col overflow-hidden border border-[var(--line)] bg-[var(--page)] shadow-2xl sm:h-full sm:rounded-2xl"
    role="dialog"
    aria-modal="true"
    aria-labelledby="pdf-title"
    tabindex="-1"
  >
    <header
      class="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--surface)] px-4 py-3 sm:px-6"
    >
      <div class="min-w-0 flex-1">
        <div
          class="font-mono text-[9px] tracking-widest text-[var(--ink-muted)]"
        >
          GAZETTE NO. {record.gazetteNumber || "—"} · {record.date ||
            "DATE NOT LISTED"}
        </div>
        <h2
          id="pdf-title"
          title={record.title}
          class="mt-1 truncate text-sm font-semibold text-[var(--ink)] sm:text-base"
        >
          {record.title}
        </h2>
      </div>
      <div
        class="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto"
      >
        <button
          class="min-h-10 rounded-lg border border-[var(--line)] px-3 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--surface-soft)]"
          type="button"
          onclick={() =>
            window.dispatchEvent(
              new CustomEvent("gazette-report-problem", {
                detail: {
                  category: error ? "pdf-rendering" : "pdf-reader",
                  gazetteNumber: record.gazetteNumber,
                  pdfPage: pageNumber,
                  zoom,
                },
              }),
            )}
        >
          Report issue
        </button>
        <button
          class="grid size-10 place-items-center rounded-lg border border-[var(--line)] text-[var(--ink-secondary)] hover:bg-[var(--surface-soft)]"
          type="button"
          aria-label="Close document viewer"
          onclick={() => void closeViewer()}
          disabled={closing}>×</button
        >
      </div>
    </header>

    <div
      class="flex shrink-0 flex-col items-stretch gap-2 border-b border-[var(--line)] bg-[var(--surface)] px-3 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-6"
    >
      <div
        class="flex w-full min-w-0 flex-nowrap items-center justify-between gap-1 sm:w-auto sm:justify-start sm:gap-2"
        role="group"
        aria-label="PDF page navigation"
      >
        <button
          class="min-h-9 shrink-0 rounded-lg border border-[var(--line)] px-2 text-[11px] text-[var(--ink-secondary)] transition hover:bg-[var(--surface-soft)] disabled:opacity-40 sm:min-h-10 sm:px-3 sm:text-xs"
          type="button"
          onclick={() => goToPage(pageNumber - 1)}
          disabled={pageNumber <= 1}
          ><span class="sm:hidden">Previous</span><span class="hidden sm:inline"
            >Previous page</span
          ></button
        >
        <label
          class="flex min-h-9 min-w-0 items-center gap-1 text-xs text-[var(--ink-secondary)] sm:min-h-10 sm:gap-2"
        >
          <span>Page</span>
          <input
            class="h-9 w-12 rounded-lg border border-[var(--line)] bg-[var(--page)] px-1 text-center text-[var(--ink)] sm:h-10 sm:w-16 sm:px-2"
            type="number"
            inputmode="numeric"
            step="1"
            min="1"
            max={pageCount || undefined}
            aria-label="Current PDF page number"
            aria-describedby="pdf-page-help"
            disabled={!pageCount}
            bind:value={pageNumber}
            onchange={() => goToPage(Number(pageNumber))}
            onkeydown={(event) => {
              if (event.key === "Enter") goToPage(Number(pageNumber));
            }}
          />
          <span class="whitespace-nowrap">of {pageCount || "—"}</span>
          <span id="pdf-page-help" class="sr-only"
            >Enter a whole page number between 1 and the document page count,
            then press Enter.</span
          >
        </label>
        <span
          class="sr-only"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {pageCount
            ? "Page " + pageNumber + " of " + pageCount
            : "PDF page count unavailable"}
        </span>
        <button
          class="min-h-9 shrink-0 rounded-lg border border-[var(--line)] px-2 text-[11px] text-[var(--ink-secondary)] transition hover:bg-[var(--surface-soft)] disabled:opacity-40 sm:min-h-10 sm:px-3 sm:text-xs"
          type="button"
          onclick={() => goToPage(pageNumber + 1)}
          disabled={pageNumber >= pageCount}
          ><span class="sm:hidden">Next</span><span class="hidden sm:inline"
            >Next page</span
          ></button
        >
      </div>
      <div
        class="flex w-full min-w-0 flex-nowrap items-center justify-between gap-1 sm:w-auto sm:justify-end sm:gap-2"
        role="group"
        aria-label="PDF zoom and text extraction controls"
      >
        <button
          class="grid size-9 shrink-0 place-items-center rounded-lg border border-[var(--line)] text-sm text-[var(--ink-secondary)] transition hover:border-[var(--line-strong)] hover:bg-[var(--surface-soft)] disabled:cursor-not-allowed disabled:opacity-40 sm:size-10"
          type="button"
          onclick={() => {
            changeZoom(zoom - ZOOM_STEP);
          }}
          aria-label="Zoom out"
          disabled={zoom <= MIN_ZOOM}>−</button
        >
        <output
          class="min-w-10 text-center font-mono text-[10px] tabular-nums text-[var(--ink-muted)] sm:min-w-12"
          aria-label="Current PDF zoom"
          aria-live="polite">{Math.round(zoom * 100)}%</output
        >
        <button
          class="grid size-9 shrink-0 place-items-center rounded-lg border border-[var(--line)] text-sm text-[var(--ink-secondary)] transition hover:bg-[var(--surface-soft)] disabled:cursor-not-allowed disabled:opacity-40 sm:size-10"
          type="button"
          onclick={() => {
            changeZoom(zoom + ZOOM_STEP);
          }}
          aria-label="Zoom in"
          disabled={zoom >= MAX_ZOOM}>+</button
        >
        <button
          class="min-h-9 shrink-0 rounded-lg border border-[var(--line)] px-2 text-[10px] font-semibold text-[var(--ink-secondary)] transition hover:bg-[var(--surface-soft)] disabled:opacity-40 sm:min-h-10"
          type="button"
          onclick={() => changeZoom(1.15)}
          aria-label="Reset zoom to 115 percent"
          disabled={Math.abs(zoom - 1.15) < 0.001}>Reset</button
        >
        <button
          class="min-h-9 shrink-0 rounded-lg border border-[var(--line)] bg-[var(--surface-soft)] px-2 text-[10px] font-semibold text-[var(--ink-secondary)] transition hover:border-[var(--line-strong)] hover:bg-[var(--page)] disabled:opacity-50 sm:min-h-10 sm:px-3 sm:text-xs"
          type="button"
          onclick={extractText}
          disabled={!pdfDocument || extracting || extracted}
          >{extracting
            ? "Extracting…"
            : extracted
              ? "Text ready"
              : "Search document"}</button
        >
      </div>
    </div>

    <div
      class="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(18rem,auto)_minmax(16rem,auto)] overflow-y-auto lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-1 lg:overflow-hidden"
    >
      <div
        class="relative min-h-[18rem] min-w-0 overflow-auto bg-[var(--surface-soft)] p-3 sm:p-6 lg:min-h-0"
      >
        {#if loading}
          <div
            class="flex h-full min-h-64 items-center justify-center text-sm text-[var(--ink-secondary)]"
            role="status"
          >
            Loading official PDF…
          </div>
        {:else if error}
          <div
            class="mx-auto mt-12 max-w-md rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 text-sm"
          >
            <strong class="text-[var(--ink)]">PDF preview unavailable</strong>
            <p class="mt-2 text-[var(--ink-secondary)]">{error}</p>
            <button
              class="mt-4 inline-flex min-h-10 items-center rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-contrast)]"
              type="button"
              onclick={() => void retryRender()}
              >Retry in-app PDF preview</button
            >
          </div>
        {:else}
          <div
            bind:this={pageFrame}
            class="mx-auto w-full max-w-full bg-white shadow-xl"
            role="img"
            aria-label={"Gazette PDF page " + pageNumber + " of " + pageCount}
          >
            <canvas
              bind:this={canvas}
              class="mx-auto block max-w-full"
              aria-hidden="true"
            ></canvas>
          </div>
        {/if}
      </div>

      <aside
        class="min-h-[16rem] min-w-0 overflow-auto border-t border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 lg:min-h-0 lg:border-l lg:border-t-0"
      >
        <h3 class="text-sm font-semibold text-[var(--ink)]">
          Document text search
        </h3>
        <p class="mt-1 text-xs leading-5 text-[var(--ink-muted)]">
          Extracted text keeps page numbers so you can return to the source
          page.
        </p>
        {#if checkingMetadata}
          <p
            class="mt-3 rounded-lg border border-[var(--line)] p-3 text-xs text-[var(--ink-secondary)]"
            role="status"
          >
            Checking the first-page Gazette heading against the portal listing…
          </p>
        {:else if metadataCheck?.status === "review"}
          <section
            class="mt-3 rounded-lg border border-amber-500/40 p-3"
            aria-live="polite"
            aria-label="Potential source metadata discrepancies"
          >
            <strong class="text-xs font-semibold text-[var(--ink)]"
              >Potential source discrepancy</strong
            >
            {#each metadataCheck.warnings as warning}
              <p class="mt-2 text-xs leading-5 text-[var(--ink-secondary)]">
                {warning}
              </p>
            {/each}
            <p class="mt-2 text-[10px] leading-4 text-[var(--ink-muted)]">
              This automated comparison is a research aid only. Check the
              original PDF and issuing record; it does not determine legal
              effect.
            </p>
          </section>
        {:else if metadataCheck?.status === "consistent"}
          <p class="mt-3 text-xs leading-5 text-[var(--ink-muted)]">
            All available Gazette number, date and department fields in the
            portal listing were readable and appear consistent with the PDF
            heading. This is not a legal verification.
          </p>
        {:else if metadataCheck?.status === "partial"}
          <p
            class="mt-3 rounded-lg border border-[var(--line)] p-3 text-xs leading-5 text-[var(--ink-secondary)]"
          >
            Only part of the portal metadata could be compared with readable
            first-page PDF text. Checked:
            {metadataCheck.comparedFields.join(", ")}. Not readable:
            {metadataCheck.unavailableFields.join(", ")}. Verify the remaining
            fields against the original document; scanned-page OCR is not
            supported.
          </p>
        {:else if metadataCheck?.status === "not-compared"}
          <p
            class="mt-3 rounded-lg border border-[var(--line)] p-3 text-xs leading-5 text-[var(--ink-secondary)]"
          >
            The PDF header lacks enough readable metadata for comparison.
            Scanned-page OCR is not supported; verify the printed heading
            manually.
          </p>
        {/if}
        {#if extracted}
          <label class="mt-4 block"
            ><span
              class="mb-2 block text-xs font-medium text-[var(--ink-secondary)]"
              >Find words in this Gazette</span
            ><input
              class="h-11 w-full rounded-lg border border-[var(--line)] bg-[var(--page)] px-3 text-sm text-[var(--ink)]"
              type="search"
              bind:value={findTerm}
              aria-label="Find words in extracted Gazette text"
              placeholder="Search extracted text…"
            /></label
          >
          {#if extractionWarning}
            <p
              class="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs leading-5 text-[var(--ink-secondary)]"
            >
              {extractionWarning}
            </p>
          {/if}
          {#if findTerm.trim()}
            <div
              class="mt-3 flex items-center justify-between text-xs text-[var(--ink-muted)]"
            >
              <span aria-live="polite" aria-atomic="true"
                >{matches.length}
                {matches.length === 1 ? "match" : "matches"} (up to 25 per page)</span
              >
              <button
                class="min-h-9 rounded-md px-3 py-1 font-semibold text-[var(--accent)] underline underline-offset-4 hover:bg-[var(--surface-soft)]"
                type="button"
                onclick={() => (findTerm = "")}
                aria-label="Clear document text search">Clear</button
              >
            </div>
            {#if matches.length === 0}
              <p
                class="mt-2 rounded-xl border border-[var(--line)] bg-[var(--page)] p-3 text-xs leading-5 text-[var(--ink-secondary)]"
              >
                No matches found in the text extracted so far. Try a shorter
                phrase. Scanned pages without selectable text are not
                searchable.
              </p>
            {/if}
            {#each matches as match}
              <button
                class="mt-2 block min-h-16 w-full rounded-lg border border-[var(--line)] p-3 text-left transition hover:border-[var(--accent)] hover:bg-[var(--surface-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                type="button"
                onclick={() => goToPage(match.page)}
                aria-label={"Go to PDF page " +
                  match.page +
                  " for this text match"}
              >
                <span
                  class="font-mono text-[10px] font-semibold text-[var(--accent)]"
                  >PAGE {match.page}</span
                >
                <span
                  class="mt-1 block text-xs leading-5 text-[var(--ink-secondary)]"
                  >{#each splitPdfMatchExcerpt(match.excerpt, findTerm) as segment}{#if segment.matched}<mark
                        class="rounded-sm bg-amber-300/70 text-slate-950 dark:bg-amber-300/30 dark:text-inherit"
                        >{segment.text}</mark
                      >{:else}{segment.text}{/if}{/each}</span
                >
              </button>
            {/each}
          {:else}
            <div
              class="mt-4 rounded-xl border border-[var(--line)] p-3 text-xs text-[var(--ink-secondary)]"
            >
              Text extracted from {extractedPages.length} pages. Enter a word or phrase
              to find matching pages.
            </div>
          {/if}
        {:else}
          <div
            class="mt-4 rounded-xl border border-[var(--line)] bg-[var(--page)] p-4 text-xs leading-5 text-[var(--ink-secondary)]"
          >
            Select “Search document” to extract searchable text from the PDF.
            Scanned pages may contain no selectable text.
          </div>
        {/if}
        <div class="mt-5 border-t border-[var(--line)] pt-4">
          <div
            class="text-[10px] font-semibold tracking-widest text-[var(--ink-muted)]"
          >
            SOURCE RECORD
          </div>
          <div class="mt-2 text-xs leading-5 text-[var(--ink-secondary)]">
            {record.department || "Department not listed"}{record.classification
              ? " · " + record.classification
              : ""}
          </div>
        </div>
      </aside>
    </div>
  </div>
</div>
