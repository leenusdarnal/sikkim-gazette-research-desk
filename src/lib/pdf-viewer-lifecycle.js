/**
 * Cancel an in-flight PDF.js render before disposing its document.
 *
 * PDF.js may reject a render promise when cancellation or destruction races
 * with page rendering. Expected teardown failures must not escape a Svelte
 * component's close or unmount lifecycle.
 *
 * @param {{ cancel?: () => void; promise?: Promise<unknown> } | null} renderTask
 * @param {{ destroy?: () => Promise<unknown> } | null} pdfDocument
 * @returns {Promise<void>}
 */
export async function disposePdfViewerResources(renderTask, pdfDocument) {
  if (renderTask) {
    try {
      renderTask.cancel?.();
    } catch {
      // A completed render cannot be cancelled.
    }

    try {
      await renderTask.promise;
    } catch {
      // PDF.js rejects the render promise when it is cancelled or destroyed.
    }
  }

  if (pdfDocument) {
    try {
      await pdfDocument.destroy?.();
    } catch {
      // Teardown must not crash the parent search page.
    }
  }
}
