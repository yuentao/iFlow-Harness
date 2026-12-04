import { afterAll, describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Regression lock for the merged bake-in loader `request-override-loader.cjs`,
 * which replaces the former output-token-limit + kimi-request-override pair.
 *
 * It pins:
 *   - only the merged loader ships next to the bundle (old files are gone);
 *   - the loader's PATCHES anchors/sentinels each hit exactly once in the
 *     committed bundle/iflow.js and round-trip idempotently;
 *   - the merged require sits in the original injection slot (between the
 *     multimodal and thinking loaders), so wrapping order is preserved;
 *   - load() applies both request patches and never double-wraps on a repeated
 *     call.
 */

interface Patch {
  id: string;
  anchor: string;
  replacement: string;
  sentinel: string;
}

interface RequestBody {
  [key: string]: unknown;
}

interface Adapter {
  configureThinkingRequest?: (modelName: string, body: RequestBody, thinkingConfig?: unknown) => unknown;
  configureNonThinkingRequest?: (modelName: string, body: RequestBody) => unknown;
  [key: string]: unknown;
}

interface Loader {
  load(adapter: Adapter): Adapter;
  PATCHES: Patch[];
  LOADER_REF: string;
  outputTokenLimit: {
    resolveLimit(modelName: string, config: unknown): number;
    DEFAULT_CONFIG: { mode: string; defaultLimit: number };
  };
  kimiRequestOverride: {
    DEFAULT_CONFIG: { requestOverrides: unknown[] };
  };
}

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

/** Reproduce an idempotent variant of vendor-cli's per-patch contract. */
function applyPatches(source: string, patches: Patch[]): string {
  for (const patch of patches) {
    expect(countOccurrences(source, patch.anchor), `anchor ${patch.id}`).toBe(1);
    // Already injected: leave the source byte-identical (idempotency).
    if (countOccurrences(source, patch.sentinel) > 0) continue;
    expect(countOccurrences(source, patch.sentinel), `sentinel pre ${patch.id}`).toBe(0);
    source = source.replace(patch.anchor, patch.replacement);
    expect(countOccurrences(source, patch.sentinel), `sentinel post ${patch.id}`).toBe(1);
    expect(countOccurrences(source, patch.replacement), `replacement ${patch.id}`).toBe(1);
  }
  return source;
}

function makeAdapter(): Adapter {
  return {
    configureThinkingRequest(_modelName: string, body: RequestBody): unknown {
      body.max_new_tokens = 8000;
      body.max_tokens = 8000;
      body.thinking = { type: "enabled" };
      return body;
    },
    configureNonThinkingRequest(_modelName: string, body: RequestBody): unknown {
      body.max_new_tokens = 8000;
      return body;
    },
  };
}

// Both loaders resolve their config paths at require() time via os.homedir().
// Point HOME at an empty temp dir so the committed defaults (not this
// machine's ~/.iflow/*.json) drive the behaviour assertions.
const TEST_HOME = mkdtempSync(join(tmpdir(), "iflow-req-override-"));
const ORIGINAL_USERPROFILE = process.env.USERPROFILE;
const ORIGINAL_HOME = process.env.HOME;
process.env.USERPROFILE = TEST_HOME;
process.env.HOME = TEST_HOME;

const require = createRequire(import.meta.url);
const loader = require("../vendor/iflow-fork/bundle/request-override-loader.cjs") as Loader;

const BUNDLE_DIR = join(process.cwd(), "vendor", "iflow-fork", "bundle");
const BUNDLE = join(BUNDLE_DIR, "iflow.js");

afterAll(() => {
  if (ORIGINAL_USERPROFILE === undefined) delete process.env.USERPROFILE;
  else process.env.USERPROFILE = ORIGINAL_USERPROFILE;
  if (ORIGINAL_HOME === undefined) delete process.env.HOME;
  else process.env.HOME = ORIGINAL_HOME;
  rmSync(TEST_HOME, { recursive: true, force: true });
});

describe("request-override-loader: bundle wiring", () => {
  it("ships only the merged loader next to the bundle", () => {
    expect(existsSync(join(BUNDLE_DIR, "request-override-loader.cjs"))).toBe(true);
    expect(existsSync(join(BUNDLE_DIR, "output-token-limit-loader.cjs"))).toBe(false);
    expect(existsSync(join(BUNDLE_DIR, "kimi-request-override-loader.cjs"))).toBe(false);
  });

  it("declares unique ids/anchors and exactly one baked require per anchor", () => {
    const ids = loader.PATCHES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const anchors = loader.PATCHES.map((p) => p.anchor);
    expect(new Set(anchors).size).toBe(anchors.length);

    const bundle = readFileSync(BUNDLE, "utf-8");
    for (const patch of loader.PATCHES) {
      expect(countOccurrences(bundle, patch.anchor), `anchor ${patch.id}`).toBe(1);
      expect(countOccurrences(bundle, patch.sentinel), `sentinel ${patch.id}`).toBe(1);
    }

    expect(countOccurrences(bundle, 'require("./output-token-limit-loader.cjs")')).toBe(0);
    expect(countOccurrences(bundle, 'require("./kimi-request-override-loader.cjs")')).toBe(0);
    expect(countOccurrences(bundle, loader.LOADER_REF + ".load(A2)")).toBe(1);
  });

  it("keeps the merged require in the original injection slot", () => {
    const bundle = readFileSync(BUNDLE, "utf-8");
    expect(bundle).toContain(
      'A2=new Dqe,require("./multimodal-model-loader.cjs").load(_4),' +
        loader.LOADER_REF +
        '.load(A2),require("./thinking-model-loader.cjs").load(A2)',
    );
  });

  it("round-trips each anchor once and is idempotent on repeated application", () => {
    const baked = readFileSync(BUNDLE, "utf-8");
    const once = applyPatches(baked, loader.PATCHES);
    const twice = applyPatches(once, loader.PATCHES);

    expect(once).toBe(baked);
    expect(twice).toBe(baked);
    for (const patch of loader.PATCHES) {
      expect(countOccurrences(twice, patch.anchor), `anchor ${patch.id}`).toBe(1);
      expect(countOccurrences(twice, patch.sentinel), `sentinel ${patch.id}`).toBe(1);
    }
  });
});

describe("request-override-loader: behaviour", () => {
  it("exports both original helper sets", () => {
    expect(loader.outputTokenLimit.resolveLimit("gpt-4o", loader.outputTokenLimit.DEFAULT_CONFIG)).toBe(
      32768,
    );
    expect(loader.kimiRequestOverride.DEFAULT_CONFIG.requestOverrides).toHaveLength(1);
  });

  it("applies output-limit and Kimi overrides together, and never double-wraps", () => {
    const adapter = makeAdapter();
    const thinkBefore = adapter.configureThinkingRequest;
    const nonThinkBefore = adapter.configureNonThinkingRequest;

    loader.load(adapter);
    const thinkAfter = adapter.configureThinkingRequest;
    const nonThinkAfter = adapter.configureNonThinkingRequest;
    expect(thinkAfter).not.toBe(thinkBefore);
    expect(nonThinkAfter).not.toBe(nonThinkBefore);

    const body: RequestBody = { temperature: 0.1 };
    adapter.configureThinkingRequest?.("kimi-k3", body, {});
    // output-token-limit: builtin 8000 cap raised to the 32768 default (floor).
    expect(body.max_new_tokens).toBe(32768);
    expect(body.max_tokens).toBe(32768);
    // kimi-request-override: fixed sampling values, legacy field removed,
    // reasoning_effort filled in when missing.
    expect(body.temperature).toBe(1);
    expect(body.top_p).toBe(0.95);
    expect(body.presence_penalty).toBe(0);
    expect(body.frequency_penalty).toBe(0);
    expect(body).not.toHaveProperty("thinking");
    expect(body.reasoning_effort).toBe("max");

    // A repeated load()/require() must leave the wrappers untouched.
    loader.load(adapter);
    expect(adapter.configureThinkingRequest).toBe(thinkAfter);
    expect(adapter.configureNonThinkingRequest).toBe(nonThinkAfter);
  });
});
