import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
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

function collectFiles(directory, extension) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return SKIP_DIRECTORIES.has(entry.name)
        ? []
        : collectFiles(path, extension);
    }
    return entry.isFile() && path.endsWith(extension) ? [path] : [];
  });
}

test("maintained Markdown contains no outbound hyperlinks or raw URLs", () => {
  const files = collectFiles(ROOT, ".md");
  const violations = [];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    if (/\]\(\s*https?:\/\//i.test(source)) {
      violations.push(file + ": Markdown link");
    }
    if (/^\s*(?:https?:\/\/|www\.)/im.test(source)) {
      violations.push(file + ": raw URL");
    }
  }
  assert.deepEqual(violations, []);
});

test("all application navigation stays inside Gazette Desk", () => {
  const files = [
    ...collectFiles(join(ROOT, "src/routes"), ".svelte"),
    ...collectFiles(join(ROOT, "src/lib/components"), ".svelte"),
  ];
  assert.ok(files.length > 0, "Expected to inspect application components");

  for (const file of files) {
    const source = readFileSync(file, "utf8");
    const newTabLinks = source.matchAll(
      /<a\b[^>]*\btarget\s*=\s*["']_blank["'][^>]*>/gi,
    );
    for (const link of newTabLinks) {
      assert.match(
        link[0],
        /\brel\s*=\s*["']noopener noreferrer["']/i,
        file + " new-tab links must prevent opener access",
      );
    }
    assert.doesNotMatch(source, /\bhref\s*=\s*["']https?:\/\//i, file);
    assert.doesNotMatch(
      source,
      /\bhref\s*=\s*\{\s*(?:record|data\.record)\.(?:pdfUrl|sourceUrl)\s*\}/i,
      file + " must use a same-origin document endpoint",
    );
  }
});

test("browser security policy has no third-party script, worker or connection origins", () => {
  const csp = readFileSync(join(ROOT, "src/lib/csp-config.js"), "utf8");
  assert.equal(/https?:\/\//i.test(csp), false);
  assert.match(csp, /"script-src":\s*\["self"/);
  assert.match(csp, /"worker-src":\s*\["self",\s*"blob:"\]/);
  assert.match(csp, /"connect-src":\s*\["self"\]/);
});

test("PDF reader is code-split and loaded only after a user opens a document", () => {
  const page = readFileSync(join(ROOT, "src/routes/+page.svelte"), "utf8");
  assert.match(
    page,
    /await import\("#lib\/components\/GazettePdfViewer\.svelte"\)/,
  );
  assert.doesNotMatch(page, /import\s+GazettePdfViewer\s+from/);
});

test("PDF viewing uses same-origin proxy endpoints and no remote OCR runtime", () => {
  const viewer = readFileSync(
    join(ROOT, "src/lib/components/GazettePdfViewer.svelte"),
    "utf8",
  );
  const archive = readFileSync(
    join(ROOT, "src/routes/archive/+page.svelte"),
    "utf8",
  );
  const detail = readFileSync(
    join(ROOT, "src/routes/gazette/[id]/+page.svelte"),
    "utf8",
  );
  assert.match(viewer, /"\/api\/pdf\?url="/);
  assert.match(archive, /"\/api\/pdf\?url="/);
  assert.match(detail, /"\/api\/pdf\?url="/);
  assert.doesNotMatch(viewer, /https?:\/\//i);
  assert.doesNotMatch(viewer, /tesseract|tessdata|cdn\./i);
});
