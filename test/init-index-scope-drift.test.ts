import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  INDEX_DIR,
  INDEX_DRIFT_REPORT,
  INDEX_MANIFEST,
  INDEX_SCOPE_CONFIG,
  runIndexGeneration,
  type IndexCompletion,
  type IndexFs,
  type IndexGenerationDeps,
  type IndexSourceFile,
} from "../src/memory/init-index.js";
import {
  INIT_INDEX_SCHEMA_VERSION,
  hashContent,
  parseManifest,
  serializeManifest,
  type InitIndexEntry,
  type InitIndexManifest,
} from "../shared/init-index.js";

const tempDirs: string[] = [];
let root: string;

beforeEach(() => {
  root = mkdtempSync(path.join(os.tmpdir(), "iflow-scope-drift-"));
  tempDirs.push(root);
});

afterAll(() => {
  for (const dir of tempDirs) {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  }
});

class FakeIndexFs implements IndexFs {
  readonly files = new Map<string, string>();
  list: IndexSourceFile[] = [];
  readonly removed: string[] = [];

  set(abs: string, content: string): void {
    this.files.set(abs, content);
  }
  get(abs: string): string | null {
    return this.files.get(abs) ?? null;
  }
  async listFiles(): Promise<IndexSourceFile[]> {
    return [...this.list];
  }
  async listIndexFiles(): Promise<string[]> {
    const prefix = `${INDEX_DIR}/`;
    const out: string[] = [];
    for (const key of this.files.keys()) {
      const rel = path.relative(root, key).replace(/\\/g, "/");
      if (rel.startsWith(prefix) && !rel.endsWith("/")) out.push(rel);
    }
    return out.sort();
  }
  async readFile(abs: string): Promise<string | null> {
    return this.get(abs);
  }
  async writeRaw(abs: string, content: string): Promise<void> {
    this.files.set(abs, content);
  }
  async rename(from: string, to: string): Promise<void> {
    const content = this.files.get(from);
    if (content === undefined) throw new Error(`rename source missing: ${from}`);
    this.files.delete(from);
    this.files.set(to, content);
  }
  async remove(abs: string): Promise<void> {
    this.files.delete(abs);
    this.removed.push(abs);
  }
  async createDirectory(): Promise<void> {}
}

function abs(rel: string): string {
  return path.join(root, rel);
}

interface Scene {
  fs: FakeIndexFs;
  deps: IndexGenerationDeps;
  memoryFiles: string[];
  prompts: string[];
  calls: number;
}

function scene(
  files: Record<string, string>,
  complete: IndexCompletion | null = null,
): Scene {
  const fs = new FakeIndexFs();
  const list: IndexSourceFile[] = [];
  for (const [rel, content] of Object.entries(files)) {
    fs.set(abs(rel), content);
    list.push({ path: abs(rel), rel, size: content.length, mtimeMs: 1 });
  }
  fs.list = list;
  fs.set(abs("AGENTS.md"), "# 项目记忆\n");
  const prompts: string[] = [];
  let calls = 0;
  const completion: IndexCompletion | null = complete
    ? async (prompt, opts) => {
        prompts.push(prompt);
        calls += 1;
        return complete(prompt, opts);
      }
    : null;
  const deps: IndexGenerationDeps = {
    fs,
    complete: completion,
    now: () => new Date("2026-01-01T00:00:00.000Z"),
  };
  return { fs, deps, memoryFiles: [abs("AGENTS.md")], prompts, get calls() { return calls; } };
}

function setScope(s: Scene, config: unknown): void {
  s.fs.set(abs(INDEX_SCOPE_CONFIG), JSON.stringify(config));
}

function run(s: Scene, mode: "full" | "incremental" = "full") {
  return runIndexGeneration({
    workspaceRoot: root,
    mode,
    options: { memoryFiles: s.memoryFiles },
    deps: s.deps,
  });
}

function envelope(ids: readonly string[]): string {
  const frasCard = (id: string): string =>
    [
      `# Module ${id}`,
      "",
      "## Responsibility",
      `- summary for ${id}.`,
      "",
      "## Coupled files",
      `- ${id}`,
      "",
      "## Contract",
      `- ${id} exposes its public API.`,
      "",
      "## Invariants",
      `- ${id} keeps a stable module id.`,
      "",
    ].join("\n");
  return JSON.stringify({
    root: `# Project Index\n\n- Module count: ${ids.length}\n`,
    upsertCards: ids.map((id) => ({
      path: `modules/${id}.md`,
      content: frasCard(id),
    })),
    removePaths: [],
    symbols: "# Symbol Index\n",
    deps: "# Dependency Edges\n",
    incomplete: null,
  });
}

const SRC = {
  "src/a.ts": "export function run(): void {}\n",
  "src/b.ts": "export class Engine {}\n",
  "README.md": "# Demo\n",
} as const;

function manifestDump(s: Scene): InitIndexManifest | null {
  const parsed = parseManifest(s.fs.get(abs(INDEX_MANIFEST)));
  return parsed.ok ? parsed.manifest : null;
}

describe("init-index scope tri-state", () => {
  it("behaves exactly as before when no scope config exists", async () => {
    const s = scene(SRC, async () => ({ text: envelope(["readme.md", "src/a.ts", "src/b.ts"]), reason: "complete" }));
    const result = await run(s);

    expect(result.degraded).toBe(false);
    expect(result.calls).toBe(1);
    expect(result.drift).toEqual({ missing: [], orphan: [], stale: [], unbaselined: [] });
    expect(s.fs.get(abs(INDEX_DRIFT_REPORT))).toBeNull();
    const manifest = manifestDump(s);
    expect(manifest?.modules.map((m) => m.id)).toEqual(["readme.md", "src/a.ts", "src/b.ts"]);
    // index scope is implicit: no scope field is serialized.
    for (const m of manifest?.modules ?? []) expect(m.scope).toBeUndefined();
  });

  it("exclude: files are never enumerated, hashed or carded", async () => {
    const s = scene(SRC, async () => ({ text: envelope(["readme.md", "src/a.ts"]), reason: "complete" }));
    setScope(s, { exclude: ["src/b.ts"] });
    const result = await run(s);

    const manifest = manifestDump(s);
    expect(manifest?.modules.map((m) => m.id)).toEqual(["readme.md", "src/a.ts"]);
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/b.ts.md`))).toBeNull();
    // Excluded files are invisible to drift too.
    expect(result.drift.unbaselined).not.toContain("src/b.ts");
    expect(s.prompts[0]).not.toContain("src/b.ts");
  });

  it("observe: hashed + in manifest, but no card, no LLM call; changes only in drift", async () => {
    const s = scene(SRC, async () => ({ text: envelope(["readme.md", "src/a.ts"]), reason: "complete" }));
    setScope(s, { observe: ["src/b.ts"] });
    await run(s);

    const first = manifestDump(s);
    const observed = first?.modules.find((m) => m.path === "src/b.ts");
    expect(observed?.scope).toBe("observe");
    expect(observed?.hash).toBe(hashContent(SRC["src/b.ts"]));
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/b.ts.md`))).toBeNull();
    expect(s.prompts[0]).not.toContain("src/b.ts");
    expect(s.calls).toBe(1); // only the two index files were batched

    // Change the observed file, then run incrementally: no card, no call, but
    // the hash change is reported as stale drift.
    s.fs.set(abs("src/b.ts"), "export class Engine { stop(): void {} }\n");
    s.fs.list = [
      { path: abs("src/a.ts"), rel: "src/a.ts", size: 10, mtimeMs: 2 },
      { path: abs("src/b.ts"), rel: "src/b.ts", size: 10, mtimeMs: 2 },
      { path: abs("README.md"), rel: "README.md", size: 10, mtimeMs: 2 },
    ];
    const callsBefore = s.calls;
    const second = await run(s, "incremental");

    expect(second.calls).toBe(0); // observe file never reaches the LLM
    expect(s.calls).toBe(callsBefore);
    expect(second.drift.stale).toEqual(["src/b.ts"]);
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/b.ts.md`))).toBeNull();
    const updated = manifestDump(s)?.modules.find((m) => m.path === "src/b.ts");
    expect(updated?.scope).toBe("observe");
    expect(updated?.hash).toBe(hashContent("export class Engine { stop(): void {} }\n"));
  });

  it("invalid config is ignored (no throw) and a warning is recorded", async () => {
    for (const [config, code] of [
      [{ observe: ["/etc/passwd"] }, "absolute-path"],
      [{ exclude: ["src/../b.ts"] }, "traversal"],
      [{ observe: "not-an-array" }, "invalid-shape"],
    ] as const) {
      const s = scene(SRC, async () => ({ text: envelope(["readme.md", "src/a.ts", "src/b.ts"]), reason: "complete" }));
      s.fs.set(abs(INDEX_SCOPE_CONFIG), JSON.stringify(config));
      const result = await run(s);

      expect(result.degraded).toBe(false);
      expect(result.errors.some((e) => e.includes(code))).toBe(true);
      expect(manifestDump(s)?.modules.map((m) => m.id)).toEqual([
        "readme.md",
        "src/a.ts",
        "src/b.ts",
      ]);
    }

    const bad = scene(SRC, async () => ({ text: envelope(["readme.md", "src/a.ts", "src/b.ts"]), reason: "complete" }));
    bad.fs.set(abs(INDEX_SCOPE_CONFIG), "{not json");
    const result = await run(bad);
    expect(result.errors.some((e) => e.includes("invalid-json"))).toBe(true);
    expect(manifestDump(bad)?.modules).toHaveLength(3);
  });
});

describe("init-index drift diagnostics", () => {
  function driftScene(): Scene {
    const s = scene(
      {
        "src/ok.ts": "export const ok = 1;\n",
        "src/stale.ts": "export const v = 2;\n",
        "src/new.ts": "export const fresh = 3;\n",
      },
      async () => ({
        text: envelope(["src/ok.ts", "src/stale.ts", "src/new.ts"]),
        reason: "complete",
      }),
    );
    const modules: InitIndexEntry[] = [
      { id: "src/ok.ts", path: "src/ok.ts", hash: hashContent("export const ok = 1;\n") },
      { id: "src/stale.ts", path: "src/stale.ts", hash: "OLD_HASH" },
      { id: "src/gone.ts", path: "src/gone.ts", hash: "h" },
    ];
    const manifest: InitIndexManifest = {
      version: INIT_INDEX_SCHEMA_VERSION,
      generatedAt: "2026-01-01T00:00:00.000Z",
      model: null,
      inputFingerprint: "seed",
      modules,
      aliases: {},
      stats: { tokens: 0, calls: 0, cacheHitRate: 1, incomplete: false },
    };
    s.fs.set(abs(INDEX_MANIFEST), serializeManifest(manifest));
    // An orphan card on disk with no manifest entry.
    s.fs.set(abs(`${INDEX_DIR}/modules/orphan.ts.md`), "# orphan\n");
    return s;
  }

  it("computes all four drift classes with repo-relative deterministic paths", async () => {
    const s = driftScene();
    const result = await run(s, "incremental");

    expect(result.drift).toEqual({
      missing: ["src/gone.ts"],
      orphan: ["orphan.ts"],
      stale: ["src/stale.ts"],
      unbaselined: ["src/new.ts"],
    });
    expect(result.mode).toBe("incremental");
  });

  it("writes drift.md deterministically and deletes it when drift clears", async () => {
    const first = driftScene();
    await run(first, "incremental");
    const report = first.fs.get(abs(INDEX_DRIFT_REPORT));
    expect(report).not.toBeNull();
    for (const header of [
      "Missing source files (missing)",
      "Orphan cards (orphan)",
      "Hash mismatch (stale)",
      "Unbaselined (unbaselined)",
    ]) {
      expect(report).toContain(header);
    }
    expect(report).toContain("- src/gone.ts");
    expect(report).toContain("- src/new.ts");

    // Same setup → identical bytes.
    const second = driftScene();
    await run(second, "incremental");
    expect(second.fs.get(abs(INDEX_DRIFT_REPORT))).toBe(report);

    // Now seed a clean baseline (manifest matches sources, no orphan card)
    // with an existing drift.md: it must be removed and reported.
    const clean = scene(
      { "src/a.ts": "export const a = 1;\n" },
      async () => ({ text: envelope(["src/a.ts"]), reason: "complete" }),
    );
    const h = hashContent("export const a = 1;\n");
    const manifest: InitIndexManifest = {
      version: INIT_INDEX_SCHEMA_VERSION,
      generatedAt: "2026-01-01T00:00:00.000Z",
      model: null,
      inputFingerprint: "seed",
      modules: [{ id: "src/a.ts", path: "src/a.ts", hash: h }],
      aliases: { "src/a.ts": "src/a.ts" },
      stats: { tokens: 0, calls: 0, cacheHitRate: 1, incomplete: false },
    };
    clean.fs.set(abs(INDEX_MANIFEST), serializeManifest(manifest));
    clean.fs.set(abs(INDEX_DRIFT_REPORT), "# stale report\n");
    const result = await run(clean, "incremental");

    expect(result.drift).toEqual({ missing: [], orphan: [], stale: [], unbaselined: [] });
    expect(result.removed).toContain(INDEX_DRIFT_REPORT);
    expect(clean.fs.get(abs(INDEX_DRIFT_REPORT))).toBeNull();
    // No drift and no pre-existing report → never written/deleted.
    expect(result.written).not.toContain(INDEX_DRIFT_REPORT);
  });
});

describe("init-index schema isolation", () => {
  function seedOldSchema(version: number): Scene {
    const s = scene(
      { "src/a.ts": "export function run(): void {}\n", "src/b.ts": "export class B {}\n" },
      async () => ({ text: envelope(["src/a.ts", "src/b.ts"]), reason: "complete" }),
    );
    const legacy: InitIndexManifest = {
      version,
      generatedAt: "2020-01-01T00:00:00.000Z",
      model: null,
      inputFingerprint: "legacy",
      modules: [
        { id: "legacy-root", path: "legacy-root", hash: "h0" },
        { id: "src/old.ts", path: "src/old.ts", hash: "h1" },
      ],
      aliases: {},
      stats: { tokens: 0, calls: 0, cacheHitRate: 1, incomplete: false },
    };
    s.fs.set(abs(INDEX_MANIFEST), JSON.stringify(legacy, null, 2));
    s.fs.set(abs(`${INDEX_DIR}/modules/legacy-root.md`), "# old card\n");
    s.fs.set(abs(`${INDEX_DIR}/modules/src/old.ts.md`), "# old card\n");
    return s;
  }

  it("an older schema version forces a full rebuild and clears old cards", async () => {
    const s = seedOldSchema(INIT_INDEX_SCHEMA_VERSION - 1);
    const result = await run(s, "incremental");

    expect(result.mode).toBe("full");
    expect(result.errors.some((e) => e.includes("schema"))).toBe(true);
    expect(result.removed).toContain(`${INDEX_DIR}/modules/legacy-root.md`);
    expect(result.removed).toContain(`${INDEX_DIR}/modules/src/old.ts.md`);
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/legacy-root.md`))).toBeNull();
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/old.ts.md`))).toBeNull();
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`))).not.toBeNull();
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/b.ts.md`))).not.toBeNull();
    const manifest = manifestDump(s);
    expect(manifest?.version).toBe(INIT_INDEX_SCHEMA_VERSION);
    expect(manifest?.modules.map((m) => m.id)).toEqual(["src/a.ts", "src/b.ts"]);
  });

  it("a newer schema version also forces a full rebuild", async () => {
    const s = seedOldSchema(INIT_INDEX_SCHEMA_VERSION + 5);
    const result = await run(s, "incremental");
    expect(result.mode).toBe("full");
    expect(result.removed).toContain(`${INDEX_DIR}/modules/legacy-root.md`);
    expect(manifestDump(s)?.modules.map((m) => m.id)).toEqual(["src/a.ts", "src/b.ts"]);
  });
});
