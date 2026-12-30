// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const homePath = new URL("../src/routes/+page.svelte", import.meta.url);
const viewerPath = new URL(
  "../src/lib/components/GazettePdfViewer.svelte",
  import.meta.url,
);
const themePath = new URL(
  "../src/lib/components/ThemeToggle.svelte",
  import.meta.url,
);
const headerPath = new URL(
  "../src/lib/components/GazetteSectionHeader.svelte",
  import.meta.url,
);
const [home, viewer, theme, header] = await Promise.all([
  readFile(homePath, "utf8"),
  readFile(viewerPath, "utf8"),
  readFile(themePath, "utf8"),
  readFile(headerPath, "utf8"),
]);

test("keeps shared Gazette navigation available on narrow screens", () => {
  const navigation = header.match(
    /<nav\s+class="([^"]+)"\s+aria-label="Main navigation"/,
  );

  assert.ok(navigation);
  assert.ok(navigation[1].includes("w-full"));
  assert.ok(navigation[1].includes("overflow-x-auto"));
  assert.ok(!navigation[1].split(/\s+/).includes("hidden"));
  assert.ok(
    header.includes('href={active === "search" ? "#search" : "/#search"}'),
  );
  assert.ok(header.includes('href="/archive"'));
  assert.ok(home.includes('<GazetteSectionHeader active="search">'));
  assert.doesNotMatch(header, /href=["']https?:\/\//);
});

test("keeps PDF controls and preview responsive", () => {
  assert.ok(viewer.includes('role="dialog"'));
  assert.ok(viewer.includes('aria-modal="true"'));
  assert.ok(viewer.includes('aria-label="Close document viewer"'));
  assert.ok(viewer.includes("goToPage(pageNumber - 1)"));
  assert.ok(viewer.includes("goToPage(pageNumber + 1)"));
  assert.ok(viewer.includes("onclick={extractText}"));
  assert.ok(viewer.includes('placeholder="Search extracted text…"'));
  assert.ok(viewer.includes("onclick={() => void retryRender()}"));
  assert.equal(viewer.includes("href={proxyUrl}"), false);
  assert.doesNotMatch(viewer, /target=["']_blank["']/);
  assert.ok(
    viewer.includes(
      "grid-rows-[minmax(18rem,auto)_minmax(16rem,auto)] overflow-y-auto lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-1 lg:overflow-hidden",
    ),
  );
  assert.ok(viewer.includes("relative min-h-[18rem] min-w-0 overflow-auto"));
  assert.ok(viewer.includes("min-h-[16rem] min-w-0 overflow-auto border-t"));
  assert.ok(
    viewer.includes('class="mx-auto w-full max-w-full bg-white shadow-xl"'),
  );
  assert.ok(viewer.includes('class="mx-auto block max-w-full"'));
  assert.ok(viewer.includes('targetCanvas.style.height = "auto"'));
});

test("keeps the shared theme control compact on narrow headers", () => {
  const themeButton = theme.match(/<button\s+class="([^"]+)"/);
  assert.ok(themeButton);
  assert.ok(themeButton[1].split(/\s+/).includes("w-fit"));
  assert.ok(themeButton[1].split(/\s+/).includes("shrink-0"));
});
