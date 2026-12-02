// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import {
  getFocusTrapDestination,
  isViewerPageShortcutTarget,
} from "../src/lib/viewer-keyboard.js";

test("wraps forward Tab from the last dialog control to the first", () => {
  const first = {};
  const last = {};

  assert.equal(getFocusTrapDestination([first, last], last, false), first);
});

test("wraps reverse Tab from the first dialog control to the last", () => {
  const first = {};
  const last = {};

  assert.equal(getFocusTrapDestination([first, last], first, true), last);
});

test(
  "moves focus into the dialog when focus is on the dialog container",
  () => {
    const first = {};
    const last = {};
    const dialog = {};

    assert.equal(getFocusTrapDestination([first, last], dialog, false), first);
    assert.equal(getFocusTrapDestination([first, last], dialog, true), last);
  },
);

test("leaves normal Tab movement alone between controls", () => {
  const first = {};
  const middle = {};
  const last = {};

  assert.equal(
    getFocusTrapDestination([first, middle, last], middle, false),
    null,
  );
  assert.equal(
    getFocusTrapDestination([first, middle, last], middle, true),
    null,
  );
});

test(
  "does not attempt to trap focus when the dialog has no focusable controls",
  () => {
    assert.equal(getFocusTrapDestination([], null, false), null);
  },
);

test("does not intercept page-turn shortcuts on interactive controls", () => {
  for (const tagName of ["A", "BUTTON", "INPUT", "SELECT", "TEXTAREA"]) {
    assert.equal(isViewerPageShortcutTarget({ tagName }), false, tagName);
  }
});

test("does not intercept page-turn shortcuts in editable content", () => {
  assert.equal(
    isViewerPageShortcutTarget({ tagName: "DIV", isContentEditable: true }),
    false,
  );
  assert.equal(
    isViewerPageShortcutTarget({
      tagName: "DIV",
      getAttribute: () => "textbox",
    }),
    false,
  );
  assert.equal(
    isViewerPageShortcutTarget({ tagName: "SPAN", closest: () => ({}) }),
    false,
  );
  assert.equal(
    isViewerPageShortcutTarget({ tagName: "SVG", closest: () => ({}) }),
    false,
  );
});

test("allows page-turn shortcuts from non-interactive document content", () => {
  assert.equal(isViewerPageShortcutTarget({ tagName: "CANVAS" }), true);
  assert.equal(isViewerPageShortcutTarget({ tagName: "DIV" }), true);
});
