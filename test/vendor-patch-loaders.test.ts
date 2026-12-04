import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Whole-surface regression lock for the vendoring patch pipeline.
 *
 * `scripts/vendor-cli.mjs` keeps a `PATCH_LOADERS` table and its
 * `applyLoaderPatches()` injects each loader's `PATCHES` into the committed
 * `bundle/iflow.js` snapshot, enforcing unique anchors and a sentinel
 * round-trip. This test mirrors that contract for EVERY loader, so a missing
 * file, a malformed entry, an anchor that drifts out of the snapshot, or a
 * change in the total patch count fails CI instead of silently shipping an
 * unpatched CLI.
 *
 * `vendor-cli.mjs` cannot be imported: it runs `mkdtempSync` / `npm pack` /
 * `applyLoaderPatches` at module top level with no main guard. The table is
 * therefore parsed from its source text — and drift in that table is exactly
 * what this test is meant to catch. Everything runs on in-memory strings; no
 * vendored file is written back.
 */

interface Patch {
  id: string;
  anchor: string;
  replacement: string;
  sentinel: string;
}

interface Loader {
  PATCHES: Patch[];
}

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const VENDOR_CLI = join(ROOT, "scripts", "vendor-cli.mjs");
const BUNDLE_DIR = join(ROOT, "vendor", "iflow-fork", "bundle");
const BUNDLE = join(BUNDLE_DIR, "iflow.js");
const EXPECTED_PATCH_TOTAL = 26;

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let at = 0;
  while ((at = haystack.indexOf(needle, at)) !== -1) {
    count++;
    at += needle.length;
  }
  return count;
}

/** Extract the PATCH_LOADERS file names from vendor-cli.mjs without running it. */
function readPatchLoaders(): string[] {
  const source = readFileSync(VENDOR_CLI, "utf-8");
  const match = source.match(/const\s+PATCH_LOADERS\s*=\s*\[([\s\S]*?)\];/);
  expect(match, "vendor-cli.mjs must declare a PATCH_LOADERS table").not.toBeNull();
  const names = Array.from(match![1]!.matchAll(/"([^"]+)"/g), (m) => m[1]!);
  expect(names.length, "PATCH_LOADERS must not be empty").toBeGreaterThan(0);
  return names;
}

describe("vendor-cli PATCH_LOADERS: snapshot contract", () => {
  it("ships every declared loader file next to the snapshot", () => {
    const loaders = readPatchLoaders();
    for (const name of loaders) {
      expect(existsSync(join(BUNDLE_DIR, name)), name).toBe(true);
    }
  });

  it("round-trips every patch and keeps the total at 26", () => {
    const loaders = readPatchLoaders();
    const bundle = readFileSync(BUNDLE, "utf-8");
    let total = 0;

    for (const name of loaders) {
      const loader = require(join(BUNDLE_DIR, name)) as Loader;
      const patches = loader.PATCHES;
      expect(Array.isArray(patches), `${name} must export PATCHES`).toBe(true);
      expect(patches.length, `${name} PATCHES must be non-empty`).toBeGreaterThan(0);
      total += patches.length;

      // Fresh copy per loader — mirrors the vendoring pipeline's shared source
      // without letting one loader's replacement mask another's anchor.
      let source = bundle;
      for (const patch of patches) {
        const label = `${name}:${patch.id}`;
        expect(typeof patch.id, `${label} id`).toBe("string");
        expect(patch.id.length, `${label} id`).toBeGreaterThan(0);
        expect(typeof patch.anchor, `${label} anchor`).toBe("string");
        expect(patch.anchor.length, `${label} anchor`).toBeGreaterThan(0);
        expect(typeof patch.replacement, `${label} replacement`).toBe("string");
        expect(patch.replacement.length, `${label} replacement`).toBeGreaterThan(0);
        expect(typeof patch.sentinel, `${label} sentinel`).toBe("string");
        expect(patch.sentinel.length, `${label} sentinel`).toBeGreaterThan(0);

        expect(countOccurrences(source, patch.anchor), `${label} anchor`).toBe(1);
        expect(countOccurrences(source, patch.sentinel), `${label} sentinel pre`).toBe(0);
        source = source.replace(patch.anchor, patch.replacement);
        expect(countOccurrences(source, patch.sentinel), `${label} sentinel post`).toBe(1);
        expect(countOccurrences(source, patch.replacement), `${label} replacement post`).toBe(1);
      }
    }

    expect(total, "total vendoring patch count").toBe(EXPECTED_PATCH_TOTAL);
  });
});
