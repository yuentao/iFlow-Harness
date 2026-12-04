import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Regression locks for the mcp-status MOD (`mcp-status-loader.cjs`).
 *
 * The loader is injected into `bundle/iflow.js` by `scripts/vendor-cli.mjs`
 * (`applyLoaderPatches`) at vendoring time, using the loader's `PATCHES`
 * table. This test pins the invariants that make that injection safe:
 *   - the committed snapshot is still un-patched, with each anchor unique;
 *   - applying the table round-trips to exactly one sentinel and one
 *     replacement per patch;
 *   - re-applying through the sentinel guard is idempotent (no double patch).
 *
 * Everything runs on in-memory strings — the vendored snapshot is never
 * written back to disk.
 */

interface Patch {
  id: string;
  anchor: string;
  replacement: string;
  sentinel: string;
}

interface Loader {
  attach(ese: unknown, rjt: unknown): void;
  record(name: unknown, status: unknown): void;
  recordError(name: unknown, err: unknown): void;
  status(agent: unknown, params: unknown): Promise<unknown>;
  PATCHES: Patch[];
}

const require = createRequire(import.meta.url);
const loader = require("../vendor/iflow-fork/bundle/mcp-status-loader.cjs") as Loader;

const BUNDLE = join(process.cwd(), "vendor", "iflow-fork", "bundle", "iflow.js");
const LOADER_FILE = join(process.cwd(), "vendor", "iflow-fork", "bundle", "mcp-status-loader.cjs");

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

/** Reproduce `applyLoaderPatches`' per-patch contract (anchor unique → replace → sentinel unique). */
function applyPatches(source: string, patches: Patch[]): string {
  for (const patch of patches) {
    expect(countOccurrences(source, patch.anchor), `anchor ${patch.id}`).toBe(1);
    expect(countOccurrences(source, patch.sentinel), `sentinel pre ${patch.id}`).toBe(0);
    source = source.replace(patch.anchor, patch.replacement);
    expect(countOccurrences(source, patch.sentinel), `sentinel post ${patch.id}`).toBe(1);
    expect(countOccurrences(source, patch.replacement), `replacement ${patch.id}`).toBe(1);
  }
  return source;
}

/** Mirror the vendoring sentinel guard: an already-injected source is left untouched. */
function applyPatchesGuarded(source: string, patches: Patch[]): string {
  for (const patch of patches) {
    if (countOccurrences(source, patch.sentinel) > 0) continue;
    expect(countOccurrences(source, patch.anchor), `anchor ${patch.id}`).toBe(1);
    source = source.replace(patch.anchor, patch.replacement);
    expect(countOccurrences(source, patch.sentinel), `sentinel post ${patch.id}`).toBe(1);
  }
  return source;
}

describe("mcp-status-loader: bundle wiring", () => {
  it("ships the loader next to the bundle", () => {
    expect(existsSync(LOADER_FILE)).toBe(true);
    expect(typeof loader.attach).toBe("function");
    expect(typeof loader.record).toBe("function");
    expect(typeof loader.recordError).toBe("function");
    expect(typeof loader.status).toBe("function");
  });

  it("declares exactly the two discovery-state patches", () => {
    expect(loader.PATCHES.map((p) => p.id).sort()).toEqual(
      ["discovery-in-progress", "discovery-completed"].sort(),
    );
    for (const patch of loader.PATCHES) {
      expect(typeof patch.anchor, `${patch.id} anchor`).toBe("string");
      expect(patch.anchor.length, `${patch.id} anchor`).toBeGreaterThan(0);
      expect(typeof patch.replacement, `${patch.id} replacement`).toBe("string");
      expect(patch.replacement.length, `${patch.id} replacement`).toBeGreaterThan(0);
      expect(typeof patch.sentinel, `${patch.id} sentinel`).toBe("string");
      expect(patch.sentinel.length, `${patch.id} sentinel`).toBeGreaterThan(0);
    }
  });

  it("keeps anchors unique and the committed snapshot un-patched", () => {
    const bundle = readFileSync(BUNDLE, "utf-8");
    const anchors = loader.PATCHES.map((p) => p.anchor);
    expect(new Set(anchors).size).toBe(anchors.length);
    for (const patch of loader.PATCHES) {
      expect(countOccurrences(bundle, patch.anchor), patch.id).toBe(1);
      // The snapshot must stay un-patched: injection happens at vendoring time.
      expect(countOccurrences(bundle, patch.sentinel), patch.id).toBe(0);
    }
  });

  it("round-trips each patch to one sentinel and one replacement", () => {
    const patched = applyPatches(readFileSync(BUNDLE, "utf-8"), loader.PATCHES);
    expect(countOccurrences(patched, "this.discoveryState=Tjt=bE.IN_PROGRESS;")).toBe(1);
    expect(countOccurrences(patched, "this.discoveryState=Tjt=bE.COMPLETED}")).toBe(1);
    expect(patched).not.toContain("this.discoveryState=bE.IN_PROGRESS;");
    expect(patched).not.toContain("this.discoveryState=bE.COMPLETED}");
  });

  it("is idempotent under a second guarded application", () => {
    const bundle = readFileSync(BUNDLE, "utf-8");
    const once = applyPatchesGuarded(bundle, loader.PATCHES);
    const twice = applyPatchesGuarded(once, loader.PATCHES);
    expect(twice).toBe(once);
    for (const patch of loader.PATCHES) {
      expect(countOccurrences(twice, patch.sentinel), patch.id).toBe(1);
      expect(countOccurrences(twice, patch.replacement), patch.id).toBe(1);
    }
  });
});
