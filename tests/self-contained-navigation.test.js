// @ts-nocheck
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SKIP_DIRECTORIES = new Set([
  ".git",
  ".svelte-kit",
  ".vercel",
  "node_modules",
  "build",
  "dist",
]);

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRECTORIES.has(entry.name)) {
        files.push(...(await listFiles(join(directory, entry.name))));
      }
    } else if (entry.isFile()) {
      files.push(join(directory, entry.name));
    }
  }
  return files;
}

test("maintained Markdown contains no outbound hyperlinks or raw URLs", async () => {
  const files = (await listFiles(ROOT)).filter((path) => path.endsWith(".md"));
  const violations = [];
  for (const path of files) {
    const content = await readFile(path, "utf8");
    if (/\]\(\s*https?:\/\//i.test(content)) {
      violations.push(path + ": Markdown link");
    }
    if (/^\s*(?:https?:\/\/|www\.)/im.test(content)) {
      violations.push(path + ": raw URL");
    }
  }
  assert.deepEqual(violations, []);
});

test("Svelte UI never navigates directly to an external host", async () => {
  const files = (await listFiles(join(ROOT, "src"))).filter((path) =>
    path.endsWith(".svelte"),
  );
  const violations = [];
  for (const path of files) {
    const content = await readFile(path, "utf8");
    if (/target\s*=\s*["']_blank["']/i.test(content)) {
      violations.push(path + ": new-window navigation");
    }
    if (/href\s*=\s*["']https?:\/\//i.test(content)) {
      violations.push(path + ": external anchor");
    }
  }
  assert.deepEqual(violations, []);
});

test("browser security policy permits only same-origin script, worker and connection sources", async () => {
  const csp = await readFile(join(ROOT, "src/lib/csp-config.js"), "utf8");
  assert.equal(/https?:\/\//i.test(csp), false);
  assert.match(csp, /"script-src":\s*\["self"/);
  assert.match(csp, /"worker-src":\s*\["self",\s*"blob:"\]/);
  assert.match(csp, /"connect-src":\s*\["self"\]/);
});

test("PDF reader is code-split and loaded only when the user opens a document", async () => {
  const page = await readFile(join(ROOT, "src/routes/+page.svelte"), "utf8");
  assert.match(page, /await import\("#lib\/components\/GazettePdfViewer\.svelte"\)/);
  assert.equal(/import\s+GazettePdfViewer\s+from/.test(page), false);
});

test("PDF documents open through the same-origin proxy", async () => {
  const viewer = await readFile(
    join(ROOT, "src/lib/components/GazettePdfViewer.svelte"),
    "utf8",
  );
  const archive = await readFile(join(ROOT, "src/routes/archive/+page.svelte"), "utf8");
  const detail = await readFile(
    join(ROOT, "src/routes/gazette/[id]/+page.svelte"),
    "utf8",
  );
  assert.match(viewer, /"\/api\/pdf\?url="/);
  assert.match(archive, /"\/api\/pdf\?url="/);
  assert.match(detail, /"\/api\/pdf\?url="/);
});
