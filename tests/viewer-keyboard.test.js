// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import {
  getFocusTrapDestination,
  isViewerPageShortcutTarget,
} from "../src/lib/viewer-keyboard.js";

test("focus wraps forward", () => {
  const first = {};
  const last = {};

  assert.equal(getFocusTrapDestination([first, last], last, false), first);
});

test("focus wraps backward", () => {
  const first = {};
  const last = {};

  assert.equal(getFocusTrapDestination([first, last], first, true), last);
});

test("focus enters from the dialog container", () => {
  const first = {};
  const last = {};
  const dialog = {};

  assert.equal(getFocusTrapDestination([first, last], dialog, false), first);
  assert.equal(getFocusTrapDestination([first, last], dialog, true), last);
});

test("focus moves normally between controls", () => {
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

test("empty dialogs keep keyboard focus on the dialog container", () => {
  const dialog = {};

  assert.equal(getFocusTrapDestination([], null, false, dialog), dialog);
  assert.equal(getFocusTrapDestination([], null, true, dialog), dialog);
  assert.equal(getFocusTrapDestination([], null, false), null);
});

test("shortcuts skip interactive controls", () => {
  for (const tagName of ["A", "BUTTON", "INPUT", "SELECT", "TEXTAREA"]) {
    assert.equal(isViewerPageShortcutTarget({ tagName }), false);
  }
});

test("shortcuts skip editable content", () => {
  const editable = { tagName: "DIV", isContentEditable: true };
  const textbox = { tagName: "DIV", getAttribute: () => "textbox" };

  assert.equal(isViewerPageShortcutTarget(editable), false);
  assert.equal(isViewerPageShortcutTarget(textbox), false);
});

test("shortcuts skip nested controls", () => {
  const iconInButton = { tagName: "SVG", closest: () => ({}) };

  assert.equal(isViewerPageShortcutTarget(iconInButton), false);
});

test("shortcuts work on document content", () => {
  assert.equal(isViewerPageShortcutTarget({ tagName: "CANVAS" }), true);
  assert.equal(isViewerPageShortcutTarget({ tagName: "DIV" }), true);
});
