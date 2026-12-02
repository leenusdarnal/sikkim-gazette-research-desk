// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import {
  getOcrPageLimit,
  getOcrRenderScale,
  MAX_OCR_PAGES,
  MAX_OCR_PIXELS,
  MAX_OCR_SCALE,
} from "../src/lib/ocr-limits.js";

test("bounds OCR to at most twenty pages", () => {
  assert.equal(getOcrPageLimit(8), 8);
  assert.equal(getOcrPageLimit(200), MAX_OCR_PAGES);
  assert.equal(getOcrPageLimit(8, 3), 3);
});

test("rejects invalid page counts without starting OCR", () => {
  for (const value of [NaN, Infinity, -1, 0, "20"]) {
    assert.equal(getOcrPageLimit(value), 0);
  }
});

test("caps OCR render scale and canvas pixel area", () => {
  const squareScale = getOcrRenderScale(1000, 1000);
  assert.ok(squareScale < MAX_OCR_SCALE);
  assert.ok(1000 * 1000 * squareScale * squareScale <= MAX_OCR_PIXELS);

  const scale = getOcrRenderScale(3000, 4000);
  assert.ok(scale <= MAX_OCR_SCALE);
  assert.ok(3000 * 4000 * scale * scale <= MAX_OCR_PIXELS + 1);
});

test("keeps rounded canvas dimensions within the pixel budget", () => {
  const dimensions = [
    [1000, 1000],
    [3000, 4000],
    [2489.7, 1000.3],
    [100000, 1],
    [1, 100000],
    [2_899_374.16, 20_494.63],
    [1234.56, 2023.45],
  ];

  for (const [width, height] of dimensions) {
    const scale = getOcrRenderScale(width, height);
    const canvasPixels = Math.ceil(width * scale) * Math.ceil(height * scale);
    assert.ok(
      canvasPixels <= MAX_OCR_PIXELS,
      `${width}x${height} exceeded the pixel budget`,
    );
    assert.ok(scale <= MAX_OCR_SCALE);
  }
});

test("rejects invalid OCR canvas dimensions and overflowing page areas", () => {
  assert.throws(() => getOcrRenderScale(0, 100), TypeError);
  assert.throws(() => getOcrRenderScale(100, Infinity), TypeError);
  assert.throws(() => getOcrRenderScale(Number.MAX_VALUE, 2), TypeError);
});
