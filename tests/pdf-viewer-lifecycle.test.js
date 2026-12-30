// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { disposePdfViewerResources } from "../src/lib/pdf-viewer-lifecycle.js";

test("cancels and settles an active render before destroying the PDF document", async () => {
  const events = [];
  let settleRender;
  const renderTask = {
    cancel() {
      events.push("cancel");
      settleRender();
    },
    promise: new Promise((resolve) => {
      settleRender = () => {
        events.push("render-settled");
        resolve();
      };
    }),
  };
  const pdfDocument = {
    async destroy() {
      events.push("destroy");
    },
  };

  await disposePdfViewerResources(renderTask, pdfDocument);

  assert.deepEqual(events, ["cancel", "render-settled", "destroy"]);
});

test("continues cleanup when render cancellation and render settlement reject", async () => {
  const events = [];
  const renderTask = {
    cancel() {
      events.push("cancel");
      throw new Error("render already completed");
    },
    promise: Promise.reject(new Error("render cancelled")),
  };
  const pdfDocument = {
    async destroy() {
      events.push("destroy");
    },
  };

  await assert.doesNotReject(
    disposePdfViewerResources(renderTask, pdfDocument),
  );
  assert.deepEqual(events, ["cancel", "destroy"]);
});

test("contains PDF document destruction errors", async () => {
  const pdfDocument = {
    async destroy() {
      throw new Error("worker already destroyed");
    },
  };

  await assert.doesNotReject(disposePdfViewerResources(null, pdfDocument));
});

test("supports closing before the PDF document finishes loading", async () => {
  await assert.doesNotReject(disposePdfViewerResources(null, null));
});
