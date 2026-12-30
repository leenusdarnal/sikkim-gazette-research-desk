// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const header = await readFile(
  new URL("../src/lib/components/GazetteSectionHeader.svelte", import.meta.url),
  "utf8",
);
const home = await readFile(
  new URL("../src/routes/+page.svelte", import.meta.url),
  "utf8",
);
const archive = await readFile(
  new URL("../src/routes/archive/+page.svelte", import.meta.url),
  "utf8",
);
const toggle = await readFile(
  new URL("../src/lib/components/ThemeToggle.svelte", import.meta.url),
  "utf8",
);
const styles = await readFile(
  new URL("../src/app.css", import.meta.url),
  "utf8",
);

test("homepage and archive share identical header geometry and navigation", () => {
  assert.ok(home.includes('<GazetteSectionHeader active="search">'));
  assert.ok(archive.includes("<GazetteSectionHeader"));
  assert.ok(header.includes("min-h-[76px]"));
  assert.ok(header.includes("max-w-[1440px]"));
  assert.ok(header.includes("justify-between"));
  assert.ok(header.includes("order-last flex w-full"));
  assert.ok(header.includes("md:order-none"));
  assert.ok(header.includes("ml-auto flex shrink-0 items-center gap-1"));
  assert.ok(header.includes("{@render actions?.()}"));
  assert.ok(header.includes("<ThemeToggle />"));
});

test("theme state remains visible and operable at mobile widths", () => {
  assert.ok(toggle.includes("min-h-9"));
  assert.ok(toggle.includes('<span class="hidden sm:inline"'));
  assert.ok(toggle.includes('aria-label="Change colour theme"'));
  assert.ok(
    toggle.includes('document.documentElement.classList.toggle("dark", dark)'),
  );
  assert.ok(
    toggle.includes(
      'document.documentElement.style.colorScheme = dark ? "dark" : "light"',
    ),
  );
});

test("light and dark themes provide separate semantic contrast tokens", () => {
  assert.ok(styles.includes(":root {"));
  assert.ok(styles.includes(":root.dark {"));
  for (const token of [
    "--page:",
    "--surface:",
    "--ink:",
    "--ink-secondary:",
    "--ink-muted:",
    "--line:",
    "--line-strong:",
    "--accent:",
    "--accent-contrast:",
  ]) {
    assert.ok(styles.includes(token), "Missing semantic theme token: " + token);
  }
});
