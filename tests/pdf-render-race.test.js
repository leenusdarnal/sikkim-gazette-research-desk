import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { cancelAndSettlePdfRender } from "../src/lib/pdf-render-lifecycle.js";

const viewerPath = new URL(
  "../src/lib/components/GazettePdfViewer.svelte",
  import.meta.url,
);
const viewer = await readFile(viewerPath, "utf8");

test("cancels and settles an active render before reuse", async () => {
  const events = [];
  let settleRender;
  const renderTask = {
    cancel() {
      events.push("cancel");
    },
    promise: new Promise((resolve) => {
      settleRender = () => {
        events.push("settled");
        resolve();
      };
    }),
  };

  const pending = cancelAndSettlePdfRender(renderTask);
  await Promise.resolve();
  assert.deepEqual(events, ["cancel"]);

  settleRender();
  await pending;
  assert.deepEqual(events, ["cancel", "settled"]);
});

test("contains completed and rejected render tasks", async () => {
  const renderTask = {
    cancel() {
      throw new Error("already completed");
    },
    promise: Promise.reject(new Error("cancelled")),
  };

  await assert.doesNotReject(cancelAndSettlePdfRender(renderTask));
});

test("accepts a missing render task", async () => {
  await assert.doesNotReject(cancelAndSettlePdfRender(null));
});

test("serializes canvas renders and ignores stale requests", () => {
  assert.ok(viewer.includes("const requestId = ++renderRequestId;"));
  assert.ok(
    viewer.includes("await cancelAndSettlePdfRender(previousRenderTask);"),
  );
  assert.ok(viewer.includes("requestId !== renderRequestId"));
  assert.ok(
    viewer.includes("if (renderTask === nextRenderTask) renderTask = null;"),
  );
  assert.ok(viewer.includes("if (renderStarted) page?.cleanup();"));
});

test("retry stays in the in-app reader instead of navigating to the proxy", () => {
  assert.ok(viewer.includes("async function retryRender()"));
  assert.ok(viewer.includes("onclick={() => void retryRender()}"));
  assert.ok(viewer.includes("Retry in-app PDF preview"));
  assert.equal(
    viewer.includes('href={proxyUrl}>Retry in-app PDF preview'),
    false,
  );
});
