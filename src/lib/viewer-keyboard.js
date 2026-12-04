const INTERACTIVE_TARGETS = new Set([
  "A",
  "BUTTON",
  "INPUT",
  "SELECT",
  "TEXTAREA",
]);

/**
 * Return the element to focus when Tab would otherwise leave a modal dialog.
 * A null result means the browser's normal in-dialog Tab movement can proceed.
 *
 * @template T
 * @param {T[]} elements
 * @param {Element | null} activeElement
 * @param {boolean} shiftKey
 * @param {T | null} fallbackElement
 * @returns {T | null}
 */
export function getFocusTrapDestination(
  elements,
  activeElement,
  shiftKey,
  fallbackElement = null,
) {
  if (!Array.isArray(elements) || elements.length === 0) {
    return fallbackElement;
  }

  const activeIndex = activeElement
    ? elements.indexOf(/** @type {T} */ (activeElement))
    : -1;
  if (shiftKey) {
    return activeIndex <= 0 ? elements[elements.length - 1] : null;
  }

  return activeIndex === -1 || activeIndex === elements.length - 1
    ? elements[0]
    : null;
}

/**
 * Prevent document page shortcuts from stealing arrow keys from controls.
 *
 * @param {EventTarget | null} target
 * @returns {boolean}
 */
export function isViewerPageShortcutTarget(target) {
  if (!target || typeof target !== "object") return false;

  const element = /** @type {HTMLElement} */ (target);
  const tagName = String(element.tagName ?? "").toUpperCase();
  const interactiveAncestor =
    typeof element.closest === "function"
      ? element.closest(
          'a, button, input, select, textarea, [role="button"], [role="link"], [role="textbox"], [contenteditable="true"]',
        )
      : null;

  return !(
    INTERACTIVE_TARGETS.has(tagName) ||
    element.isContentEditable ||
    element.getAttribute?.("role") === "textbox" ||
    interactiveAncestor
  );
}
