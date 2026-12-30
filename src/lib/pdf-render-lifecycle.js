/**
 * Cancel the active PDF.js page render and wait until it has settled before
 * reusing the same canvas. PDF.js rejects overlapping render() calls on one
 * canvas, even when the earlier task has already been asked to cancel.
 */
/** @param {{ cancel(): void, promise: Promise<unknown> } | null | undefined} renderTask */
export async function cancelAndSettlePdfRender(renderTask) {
  if (!renderTask) return;

  try {
    renderTask.cancel();
  } catch {
    // A render that already completed cannot be cancelled.
  }

  try {
    await renderTask.promise;
  } catch {
    // RenderingCancelledException and teardown rejections are expected here.
  }
}
