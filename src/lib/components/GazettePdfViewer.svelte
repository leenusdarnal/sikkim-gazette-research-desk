<script lang="ts">
  import { onMount, onDestroy, tick } from "svelte";
  import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
  import { compareGazetteMetadata } from "#lib/gazette-metadata.js";
  import {
    joinPdfTextItems,
    MAX_PDF_PAGE_TEXT_CHARACTERS,
    MAX_PDF_TEXT_CHARACTERS,
    MAX_PDF_TEXT_PAGES,
  } from "#lib/pdf-text-limits.js";
  import { buildGazetteCitation } from "#lib/gazette-citation.js";
  import {
    averageOcrConfidence,
    findPdfTextMatches,
    getOcrCandidatePages,
    mergeOcrPageText,
    splitPdfMatchExcerpt,
  } from "#lib/pdf-text-search.js";
  import {
    getOcrPageLimit,
    getOcrRenderScale,
    MAX_OCR_PAGES,
  } from "#lib/ocr-limits.js";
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
  type OcrProgress = { status?: string; progress?: number };
  type OcrWorker = {
    recognize: (image: HTMLCanvasElement) => Promise<{
      data: { text: string; confidence: number };
    }>;
    terminate: () => Promise<void>;
  };
  type TesseractModule = {
    createWorker: (
      languages: string,
      oem: number,
      options?: {
        logger?: (message: OcrProgress) => void;
        workerPath?: string;
        corePath?: string;
        langPath?: string;
      },
    ) => Promise<OcrWorker>;
  };

  let { record, onClose }: { record: GazetteRecord; onClose: () => void } =
    $props();
  let canvas = $state<HTMLCanvasElement | undefined>(undefined);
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
  let needsOcr = $state(false);
  let ocring = $state(false);
  let ocrProgress = $state(0);
  let ocrStage = $state("");
  let ocrError = $state("");
  let ocrText = $state("");
  let ocrConfidence = $state<number | null>(null);
  let fullOcrComplete = $state(false);
  let fullOcrPageCount = $state(0);
  let completedOcrPages = new Set<number>();
  let activeOcrWorker: OcrWorker | null = null;
  let findTerm = $state("");
  let copyMessage = $state("");
  let pdfDocument = $state<any>(null);
  let renderTask = $state<any>(null);
  let ocrRenderTask: any = null;
  let destroyed = false;
  let dialogElement: HTMLDivElement | undefined = $state(undefined);
  let previouslyFocusedElement: HTMLElement | null = null;

  const proxyUrl = $derived(
    "/api/pdf?url=" + encodeURIComponent(record.pdfUrl),
  );

  const matches = $derived(findPdfTextMatches(extractedPages, findTerm));

  async function renderPage() {
    if (!pdfDocument || !canvas || destroyed) return;
    try {
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          /* A completed render cannot be cancelled. */
        }
      }
      const page = await pdfDocument.getPage(pageNumber);
      const viewport = page.getViewport({ scale: zoom });
      const outputScale = Math.min(window.devicePixelRatio || 1, 2);
      const context = canvas.getContext("2d");
      if (!context)
        throw new Error("Canvas rendering is unavailable in this browser.");
      canvas.width = Math.ceil(viewport.width * outputScale);
      canvas.height = Math.ceil(viewport.height * outputScale);
      canvas.style.width = viewport.width + "px";
      canvas.style.height = "auto";
      renderTask = page.render({
        canvasContext: context,
        viewport,
        transform:
          outputScale !== 1
            ? [outputScale, 0, 0, outputScale, 0, 0]
            : undefined,
      });
      await renderTask.promise;
    } catch (cause) {
      if (
        cause instanceof Error &&
        cause.name === "RenderingCancelledException"
      )
        return;
      error =
        cause instanceof Error
          ? cause.message
          : "Unable to display this PDF page.";
    }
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
        needsOcr = metadataCheck.status === "not-compared";
      }
    } catch {
      // Keep PDF viewing available if metadata extraction is not supported.
    } finally {
      checkingMetadata = false;
    }
  }

  async function runFirstPageOcr() {
    if (!pdfDocument || !needsOcr || ocring || ocrText) return;

    ocring = true;
    ocrProgress = 0;
    ocrStage = "Loading OCR engine";
    ocrError = "";

    let worker: OcrWorker | null = null;
    let page: any = null;
    let ocrCanvas: HTMLCanvasElement | null = null;

    try {
      const moduleUrl =
        "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.esm.min.js";
      const importedTesseract = await import(
        /* @vite-ignore */ moduleUrl
      );
      const tesseract = [
        importedTesseract,
        importedTesseract.default,
        importedTesseract.default?.default,
      ].find(
        (candidate) => typeof candidate?.createWorker === "function",
      ) as TesseractModule | undefined;
      if (!tesseract) {
        throw new Error(
          "The OCR engine loaded but did not expose its worker API. Refresh the page and try again.",
        );
      }

      const ocrWorker = await tesseract.createWorker("eng", 1, {
        workerPath:
          "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/worker.min.js",
        corePath: "https://cdn.jsdelivr.net/npm/tesseract.js-core@7.0.0",
        langPath: "https://tessdata.projectnaptha.com/4.0.0",
        logger: (message) => {
          if (destroyed) return;
          ocrStage = message.status ?? "Preparing OCR";
          if (typeof message.progress === "number") {
            ocrProgress = Math.round(message.progress * 100);
          }
        },
      });
      worker = ocrWorker;
      activeOcrWorker = ocrWorker;
      if (destroyed) return;

      page = await pdfDocument.getPage(1);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = getOcrRenderScale(baseViewport.width, baseViewport.height);
      const viewport = page.getViewport({ scale });
      ocrCanvas = document.createElement("canvas");
      ocrCanvas.width = Math.ceil(viewport.width);
      ocrCanvas.height = Math.ceil(viewport.height);
      const context = ocrCanvas.getContext("2d");
      if (!context) {
        throw new Error("Canvas rendering is unavailable for OCR.");
      }

      ocrRenderTask = page.render({
        canvasContext: context,
        viewport,
      });
      await ocrRenderTask.promise;
      if (destroyed) return;

      ocrStage = "Recognizing first-page text";
      const result = await ocrWorker.recognize(ocrCanvas);
      if (destroyed) return;

      const recognizedText = String(result.data.text ?? "")
        .replace(/\s+/g, " ")
        .trim();
      if (recognizedText.length < 40) {
        throw new Error(
          "OCR could not read enough text from the first page. Open the original PDF and verify its printed heading manually.",
        );
      }

      ocrText = recognizedText;
      ocrConfidence = Number.isFinite(result.data.confidence)
        ? result.data.confidence
        : null;
      metadataCheck = compareGazetteMetadata(record, recognizedText);
      needsOcr = false;
      ocrStage = "First-page OCR complete";
      ocrProgress = 100;
    } catch (cause) {
      if (!destroyed) {
        ocrError =
          cause instanceof Error
            ? cause.message
            : "First-page OCR could not be completed.";
      }
    } finally {
      page?.cleanup();
      if (ocrCanvas) {
        ocrCanvas.width = 0;
        ocrCanvas.height = 0;
      }
      ocrRenderTask = null;
      if (worker) {
        if (activeOcrWorker === worker) activeOcrWorker = null;
        try {
          await worker.terminate();
        } catch {
          /* Worker may already have been terminated during viewer cleanup. */
        }
      }
      if (!destroyed) ocring = false;
    }
  }

  async function runDocumentOcr() {
    if (!pdfDocument || !extracted || ocring || fullOcrComplete) return;

    const maxPages = getOcrPageLimit(pdfDocument.numPages);
    if (maxPages === 0) return;

    ocring = true;
    ocrProgress = 0;
    ocrStage = "Loading OCR engine";
    ocrError = "";
    let worker: OcrWorker | null = null;
    let activePage = 0;
    let pageProgress = 0;
    const confidenceValues: number[] = [];
    const failedPages: number[] = [];
    let firstPageError = "";

    try {
      const moduleUrl =
        "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.esm.min.js";
      const importedTesseract = await import(
        /* @vite-ignore */ moduleUrl
      );
      const tesseract = [
        importedTesseract,
        importedTesseract.default,
        importedTesseract.default?.default,
      ].find(
        (candidate) => typeof candidate?.createWorker === "function",
      ) as TesseractModule | undefined;
      if (!tesseract) {
        throw new Error(
          "The OCR engine loaded but did not expose its worker API. Refresh the page and try again.",
        );
      }

      const ocrWorker = await tesseract.createWorker("eng", 1, {
        workerPath:
          "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/worker.min.js",
        corePath: "https://cdn.jsdelivr.net/npm/tesseract.js-core@7.0.0",
        langPath: "https://tessdata.projectnaptha.com/4.0.0",
        logger: (message) => {
          if (destroyed) return;
          ocrStage = `Page ${activePage || 1}: ${message.status ?? "Recognizing text"}`;
          if (typeof message.progress === "number") {
            pageProgress = message.progress;
            ocrProgress = Math.round(
              ((activePage - 1 + pageProgress) / maxPages) * 100,
            );
          }
        },
      });
      worker = ocrWorker;
      activeOcrWorker = ocrWorker;

      const ocrCandidatePages = new Set(
        getOcrCandidatePages(extractedPages, maxPages).filter(
          (number) => !completedOcrPages.has(number),
        ),
      );
      for (let number = 1; number <= maxPages; number += 1) {
        if (destroyed) return;
        activePage = number;
        pageProgress = 0;
        if (!ocrCandidatePages.has(number)) {
          ocrProgress = Math.round((number / maxPages) * 100);
          continue;
        }

        let page: any = null;
        let ocrCanvas: HTMLCanvasElement | null = null;
        try {
          page = await pdfDocument.getPage(number);
          const baseViewport = page.getViewport({ scale: 1 });
          const scale = getOcrRenderScale(
            baseViewport.width,
            baseViewport.height,
          );
          const viewport = page.getViewport({ scale });
          ocrCanvas = document.createElement("canvas");
          ocrCanvas.width = Math.ceil(viewport.width);
          ocrCanvas.height = Math.ceil(viewport.height);
          const context = ocrCanvas.getContext("2d");
          if (!context) {
            throw new Error("Canvas rendering is unavailable for OCR.");
          }

          ocrRenderTask = page.render({ canvasContext: context, viewport });
          await ocrRenderTask.promise;
          if (destroyed) return;

          const result = await ocrWorker.recognize(ocrCanvas);
          if (destroyed) return;
          const text = String(result.data.text ?? "")
            .replace(/\s+/g, " ")
            .trim();
          if (!text) {
            throw new Error(
              "No readable text was recognized on this scanned page.",
            );
          }
          if (text) {
            completedOcrPages.add(number);
            extractedPages = mergeOcrPageText(
              extractedPages,
              new Map([[number, text]]),
            );
            if (number === 1) {
              ocrText = text;
              metadataCheck = compareGazetteMetadata(record, text);
              needsOcr = false;
            }
            fullOcrPageCount = completedOcrPages.size;
          }
          if (Number.isFinite(result.data.confidence)) {
            confidenceValues.push(result.data.confidence);
          }
        } catch (cause) {
          failedPages.push(number);
          if (!firstPageError) {
            firstPageError =
              cause instanceof Error ? cause.message : "Unknown page error.";
          }
        } finally {
          page?.cleanup();
          if (ocrCanvas) {
            ocrCanvas.width = 0;
            ocrCanvas.height = 0;
          }
          ocrRenderTask = null;
        }
      }

      if (destroyed) return;
      if (failedPages.length > 0) {
        throw new Error(
          `OCR could not process scanned page(s) ${failedPages.join(", ")}: ${firstPageError}`,
        );
      }
      fullOcrPageCount = completedOcrPages.size;
      fullOcrComplete = true;
      const averageConfidence = averageOcrConfidence(confidenceValues);
      if (averageConfidence !== null) {
        ocrConfidence = averageConfidence;
      }
      ocrProgress = 100;
      ocrStage = "Document OCR complete";
      if (pdfDocument.numPages > maxPages) {
        extractionWarning = `OCR processed scanned pages within the first ${maxPages} pages. The remaining ${pdfDocument.numPages - maxPages} pages were not processed to limit browser memory and CPU use.`;
      }
    } catch (cause) {
      if (!destroyed) {
        const reason =
          cause instanceof Error
            ? cause.message
            : "Document OCR could not be completed.";
        ocrError =
          completedOcrPages.size > 0
            ? `${reason} Progress from ${completedOcrPages.size} scanned page(s) was saved. Retry to continue with the remaining pages.`
            : reason;
      }
    } finally {
      ocrRenderTask = null;
      if (worker) {
        if (activeOcrWorker === worker) activeOcrWorker = null;
        try {
          await worker.terminate();
        } catch {
          /* Worker may already have been terminated during viewer cleanup. */
        }
      }
      if (!destroyed) ocring = false;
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
      needsOcr = metadataCheck.status === "not-compared";
      extracted = true;
      if (totalCharacters < 120) {
        warnings.push(
          "Very little selectable text was found. This may be a scanned document. You can optionally run OCR on the first page to compare its printed metadata.",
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
      onClose();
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
      // Wait for Svelte to mount the canvas in the non-loading branch.
      await tick();
      await renderPage();
      void checkFirstPageMetadata();
    } catch (cause) {
      loading = false;
      error =
        cause instanceof Error
          ? cause.message
          : "Unable to open the official Gazette PDF.";
    }
  });

  onDestroy(() => {
    destroyed = true;
    try {
      renderTask?.cancel();
      ocrRenderTask?.cancel();
    } catch {
      /* Ignore cleanup errors. */
    }
    if (activeOcrWorker) void activeOcrWorker.terminate();
    activeOcrWorker = null;
    if (pdfDocument) void pdfDocument.destroy();
    if (previouslyFocusedElement?.isConnected) {
      previouslyFocusedElement.focus({ preventScroll: true });
    }
  });
</script>

<div
  class="fixed inset-0 z-50 flex items-stretch justify-center bg-black/60 p-0 backdrop-blur-sm sm:p-4"
  role="presentation"
  onclick={(event) => {
    if (event.target === event.currentTarget) onClose();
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
          onclick={() => copyCitation(pageCount ? pageNumber : undefined)}
          disabled={loading}>{copyMessage || "Copy page citation"}</button
        >
        <span class="sr-only" role="status" aria-live="polite"
          >{copyMessage}</span
        >
        <a
          class="inline-flex min-h-10 items-center rounded-lg bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent)] no-underline"
          href={record.pdfUrl}
          target="_blank"
          rel="noreferrer">Original PDF ↗</a
        >
        <button
          class="grid size-10 place-items-center rounded-lg border border-[var(--line)] text-[var(--ink-secondary)] hover:bg-[var(--surface-soft)]"
          type="button"
          aria-label="Close document viewer"
          onclick={onClose}>×</button
        >
      </div>
    </header>

    <div
      class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--surface)] px-4 py-2 sm:px-6"
    >
      <div
        class="flex min-w-0 flex-wrap items-center gap-2"
        role="group"
        aria-label="PDF page navigation"
      >
        <button
          class="min-h-10 rounded-lg border border-[var(--line)] px-3 text-xs text-[var(--ink-secondary)] transition hover:bg-[var(--surface-soft)] disabled:opacity-40"
          type="button"
          onclick={() => goToPage(pageNumber - 1)}
          disabled={pageNumber <= 1}>Previous</button
        >
        <label
          class="flex min-h-10 items-center gap-2 text-xs text-[var(--ink-secondary)]"
        >
          <span>Page</span>
          <input
            class="h-10 w-16 rounded-lg border border-[var(--line)] bg-[var(--page)] px-2 text-center text-[var(--ink)]"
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
          <span>of {pageCount || "—"}</span>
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
          class="min-h-10 rounded-lg border border-[var(--line)] px-3 text-xs text-[var(--ink-secondary)] transition hover:bg-[var(--surface-soft)] disabled:opacity-40"
          type="button"
          onclick={() => goToPage(pageNumber + 1)}
          disabled={pageNumber >= pageCount}>Next</button
        >
      </div>
      <div
        class="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end"
        role="group"
        aria-label="PDF zoom and text extraction controls"
      >
        <button
          class="grid size-10 shrink-0 place-items-center rounded-lg border border-[var(--line)] text-sm text-[var(--ink-secondary)] transition hover:border-[var(--line-strong)] hover:bg-[var(--surface-soft)] disabled:cursor-not-allowed disabled:opacity-40"
          type="button"
          onclick={() => {
            changeZoom(zoom - ZOOM_STEP);
          }}
          aria-label="Zoom out"
          disabled={zoom <= MIN_ZOOM}>−</button
        >
        <output
          class="min-w-12 text-center font-mono text-[10px] tabular-nums text-[var(--ink-muted)]"
          aria-label="Current PDF zoom"
          aria-live="polite">{Math.round(zoom * 100)}%</output
        >
        <button
          class="grid size-10 place-items-center rounded-lg border border-[var(--line)] text-sm text-[var(--ink-secondary)] transition hover:bg-[var(--surface-soft)] disabled:cursor-not-allowed disabled:opacity-40"
          type="button"
          onclick={() => {
            changeZoom(zoom + ZOOM_STEP);
          }}
          aria-label="Zoom in"
          disabled={zoom >= MAX_ZOOM}>+</button
        >
        <button
          class="min-h-10 rounded-lg border border-[var(--line)] px-2 text-[10px] font-semibold text-[var(--ink-secondary)] transition hover:bg-[var(--surface-soft)] disabled:opacity-40"
          type="button"
          onclick={() => changeZoom(1.15)}
          aria-label="Reset zoom to 115 percent"
          disabled={Math.abs(zoom - 1.15) < 0.001}>115%</button
        >
        <button
          class="min-h-10 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-contrast)] transition hover:brightness-110 disabled:opacity-50"
          type="button"
          onclick={extractText}
          disabled={!pdfDocument || extracting || extracted}
          >{extracting
            ? "Extracting…"
            : extracted
              ? "Text extracted"
              : "Search document"}</button
        >
      </div>
    </div>

    <div
      class="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,0.9fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-1"
    >
      <div
        class="relative min-h-0 min-w-0 overflow-auto bg-[var(--surface-soft)] p-3 sm:p-6"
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
            <a
              class="mt-4 inline-flex min-h-10 items-center rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-contrast)] no-underline"
              href={record.pdfUrl}
              target="_blank"
              rel="noreferrer">Open original PDF ↗</a
            >
          </div>
        {:else}
          <div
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
        class="min-h-0 min-w-0 overflow-auto border-t border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 lg:border-l lg:border-t-0"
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
            The readable Gazette number/date and department in the PDF header
            appear consistent with the portal listing. This is not a legal
            verification.
          </p>
        {:else if metadataCheck?.status === "not-compared"}
          <p class="mt-3 text-xs leading-5 text-[var(--ink-muted)]">
            The first-page header did not contain enough readable Gazette
            metadata for an automatic comparison.
          </p>
        {/if}
        {#if needsOcr && !ocrText}
          <section class="mt-3 rounded-lg border border-[var(--line)] p-3">
            <strong class="text-xs font-semibold text-[var(--ink)]">
              Scanned or partially readable first page
            </strong>
            <p class="mt-2 text-xs leading-5 text-[var(--ink-secondary)]">
              OCR can try to read the printed Gazette heading. It processes only
              page 1 in this browser. The OCR engine and English model are
              downloaded from public CDNs; the PDF itself is not uploaded.
            </p>
            <button
              class="mt-3 min-h-10 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-contrast)] disabled:opacity-50"
              type="button"
              onclick={runFirstPageOcr}
              disabled={ocring}
            >
              {ocring
                ? "Running OCR…"
                : ocrError
                  ? "Retry first-page OCR"
                  : "Run OCR on first page"}
            </button>
            {#if ocring}
              <div class="mt-3" role="status" aria-live="polite">
                <div
                  class="flex items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]"
                >
                  <span>{ocrStage}</span>
                  <span>{ocrProgress}%</span>
                </div>
                <div
                  class="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface-soft)]"
                  role="progressbar"
                  aria-label="First-page OCR progress"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  aria-valuenow={ocrProgress}
                  aria-valuetext={ocrStage + ", " + ocrProgress + "%"}
                >
                  <div
                    class="h-full rounded-full bg-[var(--accent)] transition-[width]"
                    style={"width:" + ocrProgress + "%"}
                  ></div>
                </div>
              </div>
            {/if}
            {#if ocrError}
              <p
                class="mt-2 text-xs leading-5 text-amber-700 dark:text-amber-300"
                role="alert"
              >
                {ocrError}
              </p>
            {/if}
          </section>
        {/if}
        {#if ocrText}
          <p
            class="mt-3 rounded-lg border border-[var(--line)] p-3 text-xs leading-5 text-[var(--ink-secondary)]"
          >
            First-page OCR completed{ocrConfidence !== null
              ? " · " + Math.round(ocrConfidence) + "% confidence"
              : ""}. This is an approximate reading; verify the visible PDF
            heading before relying on the comparison.
          </p>
        {/if}
        {#if extracted}
          {#if extractedPages.some((item) => item.page <= MAX_OCR_PAGES && item.text.length < 40) && !fullOcrComplete}
            <section
              class="mb-4 rounded-xl border border-[var(--line)] bg-[var(--page)] p-3"
            >
              <strong class="text-xs font-semibold text-[var(--ink)]"
                >Search scanned pages with OCR</strong
              >
              <p class="mt-2 text-xs leading-5 text-[var(--ink-secondary)]">
                OCR runs locally in this browser and adds recognized text to
                page search. It processes scanned pages within the first {MAX_OCR_PAGES}
                pages only; later pages are left untouched to limit memory and CPU
                use. The OCR engine and English model are downloaded from public CDNs.
                The PDF is not uploaded.
              </p>
              <button
                class="mt-3 min-h-10 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-contrast)] disabled:opacity-50"
                type="button"
                onclick={runDocumentOcr}
                disabled={ocring}
              >
                {ocring
                  ? "Processing document…"
                  : "OCR scanned pages (up to " + MAX_OCR_PAGES + ")"}
              </button>
              {#if ocring}
                <div
                  class="mt-3 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3"
                >
                  <div class="flex items-start justify-between gap-3 text-xs">
                    <p
                      class="min-w-0 font-medium text-[var(--ink-secondary)]"
                      role="status"
                      aria-live="polite"
                      aria-atomic="true"
                    >
                      {ocrStage}
                    </p>
                    <span
                      class="shrink-0 font-mono tabular-nums text-[var(--ink)]"
                      >{ocrProgress}%</span
                    >
                  </div>
                  <div
                    class="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface-soft)]"
                    role="progressbar"
                    aria-label="Multi-page OCR progress"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    aria-valuenow={ocrProgress}
                    aria-valuetext={ocrStage + ", " + ocrProgress + "%"}
                  >
                    <div
                      class="h-full rounded-full bg-[var(--accent)] transition-[width] duration-200 motion-reduce:transition-none"
                      style={"width:" + ocrProgress + "%"}
                    ></div>
                  </div>
                  <p class="mt-2 text-[10px] leading-4 text-[var(--ink-muted)]">
                    Keep this document open while OCR runs. Recognized pages
                    become searchable as they finish.
                  </p>
                </div>
              {/if}
              {#if ocrError}
                <p
                  class="mt-2 text-xs leading-5 text-amber-700 dark:text-amber-300"
                  role="alert"
                >
                  {ocrError}
                </p>
              {/if}
            </section>
          {:else if fullOcrComplete}
            <p
              class="mb-4 rounded-lg border border-[var(--line)] p-3 text-xs leading-5 text-[var(--ink-secondary)]"
            >
              OCR finished. Recognized text was added for {fullOcrPageCount} scanned
              pages. Confidence is approximate; verify the original PDF before relying
              on the text.
            </p>
          {/if}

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
                phrase or run OCR if this Gazette contains scanned pages.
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
          <a
            class="mt-3 inline-flex text-xs font-semibold text-[var(--accent)] underline underline-offset-4"
            href={record.sourceUrl}
            target="_blank"
            rel="noreferrer">Official listing ↗</a
          >
        </div>
      </aside>
    </div>
  </div>
</div>
