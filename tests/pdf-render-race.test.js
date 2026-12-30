import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { cancelAndSettlePdfRender } from "../src/lib/pdf-render-lifecycle.js";

const viewerPath = new URL(
  "../src/lib/components/GazettePdfViewer.svelte",
  import.meta.url,
);
const viewer = await readFile(viewerPath, "utf8");

test(
  "cancels and settles an active render before the canvas can be reused",
  async () => {
    const events = [];
    let settleRender;
    const renderTask = {
      cancel() {
        events.push("cancel");
      },
      promise: new Promise((resolve) => {
        settleRender = () => {
          events.push("render-settled");
          resolve();
        };
      }),
    };

    const pending = cancelAndSettlePdfRender(renderTask);
    await Promise.resolve();
    assert.deepEqual(events, ["cancel"]);

    settleRender();
    await pending;
    assert.deepEqual(events, ["cancel", "render-settled"]);
  },
);

test(
  "contains already-finished and rejected render tasks during cancellation",
  async () => {
    const events = [];
    const renderTask = {
      cancel() {
        events.push("cancel");
        throw new Error("render already completed");
      },
      promise: Promise.reject(new Error("render cancelled")),
    };

    await assert.doesNotReject(cancelAndSettlePdfRender(renderTask));
    assert.deepEqual(events, ["cancel"]);
  },
);

test("accepts an empty render task", async () => {
  await assert.doesNotReject(cancelAndSettlePdfRender(null));
});

test(
  "serializes replacement renders and ignores stale page requests",
  () => {
    assert.ok(viewer.includes("const requestId = ++renderRequestId;"));
    assert.ok(
      viewer.includes("await cancelAndSettlePdfRender(previousRenderTask);"),
    );
    assert.ok(viewer.includes("requestId !== renderRequestId"));
    assert.ok(
      viewer.includes("if (renderTask === nextRenderTask) renderTask = null;"),
    );
    assert.ok(viewer.includes("if (renderStarted) page?.cleanup();"));
  },
);

test(
  "retry repeats the in-app render instead of navigating away to the PDF proxy",
  () => {
    assert.ok(viewer.includes("async function retryRender()"));
    assert.match(
      viewer,
      /type="button"[\s\S]*?onclick=\{\(\) => void retryRender\(\)\}[\s\S]*?Retry in-app PDF preview/,
    );
    assert.equal(
      viewer.includes('href={proxyUrl}>Retry in-app PDF preview'),
      false,
    );
  },
);
