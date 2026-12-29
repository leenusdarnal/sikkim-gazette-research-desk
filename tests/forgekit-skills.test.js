import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const SKILLS = [
  "research-and-documentation",
  "spec-driven-development",
  "debug-and-verify",
  "production-code-review",
  "threat-modeling",
];

for (const skill of SKILLS) {
  test(`keeps the ${skill} GitHub Copilot mirror byte-identical`, async () => {
    const [canonical, copilotMirror] = await Promise.all([
      readFile(
        new URL(`../.agents/skills/${skill}/SKILL.md`, import.meta.url),
        "utf8",
      ),
      readFile(
        new URL(`../.github/skills/${skill}/SKILL.md`, import.meta.url),
        "utf8",
      ),
    ]);

    assert.equal(copilotMirror, canonical);
  });
}
