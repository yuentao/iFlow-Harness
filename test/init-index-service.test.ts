import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  INDEX_DIR,
  INDEX_MANAGED_END,
  INDEX_MANAGED_START,
  INDEX_MANIFEST,
  INDEX_POINTER,
  INDEX_ROOT_CARD,
  applyIndexPointers,
  buildEnrichmentOutline,
  cardIndexPath,
  createVscodeIndexFs,
  ENRICH_BATCH_MAX_CHARS,
  ENRICH_BATCH_MAX_FILES,
  ENRICH_BATCH_MAX_OUTPUT_TOKENS,
  ENRICH_FILE_OUTLINE_CHARS,
  ENRICH_DEFAULT_CONCURRENCY,
  ENRICH_MAX_CONCURRENCY,
  INDEX_RETRY_MAX_DEPTH,
  ENRICHMENT_TIME_BUDGET_MS,
  filterIndexFiles,
  parseIndexEnvelope,
  partitionEnrichmentBatches,
  readManagedIndexPointers,
  resolveIndexPath,
  runIndexGeneration,
  setManagedIndexBlock,
  validateIndexCardPath,
  type EnrichmentBatchProgress,
  type IndexCompletion,
  type IndexFs,
  type IndexGenerationDeps,
  type IndexSourceFile,
} from "../src/memory/init-index.js";
import {
  compileIgnoreRules,
  extractDependencies,
  extractSymbols,
} from "../src/memory/init-index.js";
import {
  INIT_INDEX_SCHEMA_VERSION,
  INDEX_TOKEN_BUDGETS,
  checkIndexReferences,
  estimateIndexTokens,
  extractIndexReferences,
  extractPointers,
  hashContent,
  makeModuleId,
  parseManifest,
  resolveIndexPointer,
  type Tokenizer,
} from "../shared/init-index.js";
import {
  INTERNAL_PROMPT_IDLE_MS,
  INTERNAL_PROMPT_TIMEOUT_MS,
} from "../shared/panel-constants.js";

const tempDirs: string[] = [];
let root: string;

beforeEach(() => {
  root = mkdtempSync(path.join(os.tmpdir(), "iflow-init-index-"));
  tempDirs.push(root);
});

afterAll(() => {
  for (const dir of tempDirs) {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  }
});

/** In-memory seam: records every final destination written through rename. */
class FakeIndexFs implements IndexFs {
  readonly files = new Map<string, string>();
  list: IndexSourceFile[] = [];
  readonly writes: string[] = [];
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
    this.writes.push(to);
  }
  async remove(abs: string): Promise<void> {
    this.files.delete(abs);
    this.removed.push(abs);
  }
  async createDirectory(_dir: string): Promise<void> {
    // in-memory adapter: directories are implicit
  }
}

interface SceneOptions {
  files: Record<string, string>;
  complete?: IndexCompletion | null;
  memory?: Record<string, string>;
  now?: () => Date;
  tokenizer?: Tokenizer;
}

function abs(rel: string): string {
  return path.join(root, rel);
}

function scene(options: SceneOptions): {
  fs: FakeIndexFs;
  deps: IndexGenerationDeps;
  memoryFiles: string[];
  prompts: string[];
  completionOpts: Array<{ timeoutMs: number; idleMs: number }>;
} {
  const fs = new FakeIndexFs();
  const list: IndexSourceFile[] = [];
  for (const [rel, content] of Object.entries(options.files)) {
    fs.set(abs(rel), content);
    list.push({ path: abs(rel), rel, size: content.length, mtimeMs: 1 });
  }
  fs.list = list;
  const memoryFiles: string[] = [];
  for (const [rel, content] of Object.entries(options.memory ?? {})) {
    fs.set(abs(rel), content);
    memoryFiles.push(abs(rel));
  }
  const prompts: string[] = [];
  const completionOpts: Array<{ timeoutMs: number; idleMs: number }> = [];
  const completion =
    options.complete === undefined
      ? null
      : options.complete === null
        ? null
        : async (prompt: string, opts: { timeoutMs: number; idleMs: number }) => {
            prompts.push(prompt);
            completionOpts.push(opts);
            return options.complete!(prompt, opts);
          };
  const deps: IndexGenerationDeps = {
    fs,
    complete: completion,
    now: options.now ?? (() => new Date("2026-01-01T00:00:00.000Z")),
    tokenizer: options.tokenizer,
  };
  return { fs, deps, memoryFiles, prompts, completionOpts };
}

/** A FRAS-valid model card used by fake completions. `marker` is embedded in
 * Responsibility so existing assertions can still recognise accepted cards. */
function frasCard(id: string, marker = `LLM summary for ${id}`): string {
  return [
    `# Module ${id}`,
    "",
    "## Responsibility",
    `- ${marker}.`,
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
}

/** A deterministic envelope in the incremental contract used by every batch.
 * Its root references every generated card with v4 backtick plain-text paths. */
function fullEnvelope(moduleIds: readonly string[], fence = false): string {
  const body = JSON.stringify({
    root: [
      "# Project Index",
      "",
      `- Module count: ${moduleIds.length}`,
      "",
      "## Modules",
      "",
      ...moduleIds.flatMap((id) => [
        `- ${id} — 摘要`,
        `\`modules/${id}.md\``,
        "",
      ]),
    ].join("\n"),
    upsertCards: moduleIds.map((id) => ({
      path: `modules/${id}.md`,
      content: frasCard(id),
    })),
    removePaths: [],
    symbols: "# Symbol Index\n- run | function | llm-generated\n",
    deps: "# Dependency Edges\n- src/a.ts | src/b.ts | import | src/a.ts:1\n",
    incomplete: null,
  });
  return fence ? `\`\`\`json\n${body}\n\`\`\`` : body;
}

const SOURCE_FILES: Record<string, string> = {
  "README.md": "# Demo\n\nBuild and test commands go here.\n",
  "src/a.ts": "export function run(x: number): number { return x; }\n",
  "src/b.ts": "export class Engine { start(): void {} }\n",
};

/** One card per source file; ids are normalized lowercase file paths. */
const FILE_IDS = ["readme.md", "src/a.ts", "src/b.ts"] as const;

function runFull(s: ReturnType<typeof scene>, memoryFiles = s.memoryFiles) {
  return runIndexGeneration({
    workspaceRoot: root,
    mode: "full",
    options: { memoryFiles },
    deps: s.deps,
  });
}

describe("init-index service: full generation", () => {
  it("writes one card per source file and injects the pointer", async () => {
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n\n## 约定\n\n- keep me\n" },
      complete: async () => ({ text: fullEnvelope(FILE_IDS), reason: "complete" }),
    });
    const result = await runFull(s);

    expect(result.degraded).toBe(false);
    expect(result.degradationReason).toBeNull();
    expect(result.calls).toBe(1);
    expect(result.files).toContain(INDEX_MANIFEST);
    expect(result.files).toContain(INDEX_ROOT_CARD);
    expect(result.files).toContain(`${INDEX_DIR}/symbols.md`);
    expect(result.files).toContain(`${INDEX_DIR}/deps.md`);
    for (const id of FILE_IDS) {
      const rel = `${INDEX_DIR}/modules/${id}.md`;
      expect(result.files).toContain(rel);
      expect(result.written).toContain(rel);
      expect(s.fs.get(abs(rel))).toContain(`LLM summary for ${id}`);
    }
    // Directory-level cards must no longer be generated.
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src.md`))).toBeNull();
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/(root).md`))).toBeNull();
    expect(s.fs.get(abs(INDEX_ROOT_CARD))).toContain("`modules/src/a.ts.md`");

    const manifest = parseManifest(s.fs.get(abs(INDEX_MANIFEST)));
    expect(manifest.ok).toBe(true);
    if (manifest.ok) {
      expect(manifest.manifest.version).toBe(INIT_INDEX_SCHEMA_VERSION);
      expect(manifest.manifest.modules.map((m) => m.id)).toEqual([...FILE_IDS]);
      expect(manifest.manifest.modules.map((m) => m.path)).toEqual([
        "README.md",
        "src/a.ts",
        "src/b.ts",
      ]);
      const a = manifest.manifest.modules.find((m) => m.path === "src/a.ts");
      expect(a?.hash).toBe(hashContent(SOURCE_FILES["src/a.ts"]!));
      expect(manifest.manifest.stats.incomplete).toBe(false);
    }

    const memory = s.fs.get(abs("AGENTS.md")) ?? "";
    expect(memory).toContain(INDEX_MANAGED_START);
    expect(memory).toContain(INDEX_MANAGED_END);
    expect(memory).toContain(`@${INDEX_POINTER}`);
    expect(memory).toContain("- keep me");
  });

  it("is idempotent: a second identical run writes nothing and keeps manifest bytes", async () => {
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({ text: fullEnvelope(FILE_IDS), reason: "complete" }),
    });
    await runFull(s);
    const writesAfterFirst = s.fs.writes.length;
    const manifestAfterFirst = s.fs.get(abs(INDEX_MANIFEST));
    const memoryAfterFirst = s.fs.get(abs("AGENTS.md"));

    const second = await runFull(s);
    expect(second.written).toEqual([]);
    expect(s.fs.writes.length).toBe(writesAfterFirst);
    expect(s.fs.get(abs(INDEX_MANIFEST))).toBe(manifestAfterFirst);
    expect(s.fs.get(abs("AGENTS.md"))).toBe(memoryAfterFirst);
  });

  it("sends the rendered template with tree and excerpts to the completion seam", async () => {
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({ text: fullEnvelope(FILE_IDS), reason: "complete" }),
    });
    await runFull(s);
    expect(s.prompts).toHaveLength(1);
    const prompt = s.prompts[0] ?? "";
    expect(prompt).toContain("README.md");
    expect(prompt).toContain("Build and test commands go here.");
    expect(prompt).not.toContain("{{tree}}");
    expect(prompt).not.toContain("{{excerpts}}");
  });

  it("uses the shared 180s/90s internal-prompt defaults for the direct completion", async () => {
    expect(INTERNAL_PROMPT_TIMEOUT_MS).toBe(180_000);
    expect(INTERNAL_PROMPT_IDLE_MS).toBe(90_000);
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({ text: fullEnvelope(FILE_IDS), reason: "complete" }),
    });
    await runFull(s);
    expect(s.completionOpts).toEqual([
      { timeoutMs: INTERNAL_PROMPT_TIMEOUT_MS, idleMs: INTERNAL_PROMPT_IDLE_MS },
    ]);
  });

  it("honors an explicit timeout/idle override over the shared defaults", async () => {
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({ text: fullEnvelope(FILE_IDS), reason: "complete" }),
    });
    await runIndexGeneration({
      workspaceRoot: root,
      mode: "full",
      options: { memoryFiles: s.memoryFiles, timeoutMs: 5_000, idleMs: 1_000 },
      deps: s.deps,
    });
    expect(s.completionOpts).toEqual([{ timeoutMs: 5_000, idleMs: 1_000 }]);
  });
});

describe("init-index service: incremental generation", () => {
  it("rewrites only added/changed file cards and deletes removed ones", async () => {
    const initial: Record<string, string> = {
      "src/a.ts": "export function run(): void {}\n",
      "src/b.ts": "export class Engine {}\n",
      "docs/readme.md": "# Guide\n",
    };
    const first = scene({
      files: initial,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({
        text: fullEnvelope(["docs/readme.md", "src/a.ts", "src/b.ts"]),
        reason: "complete",
      }),
    });
    await runFull(first);
    expect(first.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`))).toContain(
      "LLM summary for src/a.ts",
    );
    expect(first.fs.get(abs(`${INDEX_DIR}/modules/docs/readme.md.md`))).toContain(
      "LLM summary for docs/readme.md",
    );

    const changed: Record<string, string> = {
      "src/a.ts": "export function run(): number { return 1; }\n",
      "src/b.ts": initial["src/b.ts"]!,
      "src/c.ts": "export const added = true;\n",
      "tests/x.ts": "export function check(): void {}\n",
    };
    const second = scene({
      files: changed,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({
        text: JSON.stringify({
          upsertCards: [
            { path: "modules/src/a.ts.md", content: frasCard("src/a.ts", "UPDATED") },
            { path: "modules/src/c.ts.md", content: frasCard("src/c.ts", "NEW") },
            { path: "modules/tests/x.ts.md", content: frasCard("tests/x.ts", "NEW") },
          ],
          removePaths: ["modules/docs/readme.md.md"],
        }),
        reason: "complete",
      }),
    });
    // Seed the second scene with the first run's on-disk state.
    for (const [key, content] of first.fs.files) second.fs.set(key, content);
    for (const [rel, content] of Object.entries(changed)) second.fs.set(abs(rel), content);
    second.fs.list = Object.entries(changed).map(([rel, content]) => ({
      path: abs(rel),
      rel,
      size: content.length,
      mtimeMs: 2,
    }));

    const result = await runIndexGeneration({
      workspaceRoot: root,
      mode: "incremental",
      options: { memoryFiles: second.memoryFiles },
      deps: second.deps,
    });

    expect(result.mode).toBe("incremental");
    expect(result.degraded).toBe(false);
    expect(result.written).toContain(`${INDEX_DIR}/modules/src/a.ts.md`);
    expect(result.written).toContain(`${INDEX_DIR}/modules/src/c.ts.md`);
    expect(result.written).toContain(`${INDEX_DIR}/modules/tests/x.ts.md`);
    expect(result.written).not.toContain(`${INDEX_DIR}/modules/docs/readme.md.md`);
    expect(result.written).not.toContain(INDEX_ROOT_CARD);
    // P0: symbols.md is a repo-wide static fact. Added modules change the
    // full-repo symbol set, so it is refreshed from static extraction (never
    // from a single batch's model override).
    expect(result.written).toContain(`${INDEX_DIR}/symbols.md`);
    const symbolsAfter = second.fs.get(abs(`${INDEX_DIR}/symbols.md`)) ?? "";
    expect(symbolsAfter).toContain("added");
    expect(symbolsAfter).toContain("check");
    expect(result.removed).toContain(`${INDEX_DIR}/modules/docs/readme.md.md`);
    expect(second.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`))).toContain("UPDATED");
    expect(second.fs.get(abs(`${INDEX_DIR}/modules/src/c.ts.md`))).toContain("NEW");
    expect(second.fs.get(abs(`${INDEX_DIR}/modules/docs/readme.md.md`))).toBeNull();
    // Unchanged file card and root card keep their original bytes.
    expect(second.fs.get(abs(`${INDEX_DIR}/modules/src/b.ts.md`))).toBe(
      first.fs.get(abs(`${INDEX_DIR}/modules/src/b.ts.md`)),
    );
    expect(second.fs.get(abs(INDEX_ROOT_CARD))).toBe(first.fs.get(abs(INDEX_ROOT_CARD)));
    const manifest = parseManifest(second.fs.get(abs(INDEX_MANIFEST)));
    if (manifest.ok) {
      expect(manifest.manifest.modules.map((m) => m.id)).toEqual([
        "src/a.ts",
        "src/b.ts",
        "src/c.ts",
        "tests/x.ts",
      ]);
    }
  });

  it("degrades incrementally: static cards for changed files, stale cards removed", async () => {
    const first = scene({
      files: {
        "src/a.ts": "export function run(): void {}\n",
        "docs/readme.md": "# Guide\n",
      },
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({
        text: fullEnvelope(["docs/readme.md", "src/a.ts"]),
        reason: "complete",
      }),
    });
    await runFull(first);

    const second = scene({
      files: {
        "src/a.ts": "export function run(): number { return 2; }\n",
      },
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: null,
    });
    for (const [key, content] of first.fs.files) second.fs.set(key, content);
    second.fs.set(abs("src/a.ts"), "export function run(): number { return 2; }\n");
    second.fs.list = [
      { path: abs("src/a.ts"), rel: "src/a.ts", size: 30, mtimeMs: 2 },
    ];

    const result = await runIndexGeneration({
      workspaceRoot: root,
      mode: "incremental",
      options: { memoryFiles: second.memoryFiles },
      deps: second.deps,
    });

    expect(result.degraded).toBe(true);
    const card = second.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`));
    expect(card).toContain("`src/a.ts`");
    expect(card).toContain("Symbol count: 1");
    expect(card).toContain("## Key Exports");
    expect(card).toContain("## Notable Dependencies");
    expect(second.fs.get(abs(`${INDEX_DIR}/symbols.md`))).toContain("run");
    expect(second.fs.get(abs(`${INDEX_DIR}/modules/docs/readme.md.md`))).toBeNull();
    expect(second.fs.get(abs(`${INDEX_DIR}/incomplete.md`))).not.toBeNull();
  });

  it("removes a deleted file's card and manifest entry", async () => {
    const first = scene({
      files: {
        "src/a.ts": "export function run(): void {}\n",
        "src/b.ts": "export class Engine {}\n",
      },
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: null,
    });
    await runFull(first);
    expect(first.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`))).not.toBeNull();
    expect(first.fs.get(abs(`${INDEX_DIR}/modules/src/b.ts.md`))).not.toBeNull();

    const second = scene({
      files: { "src/b.ts": "export class Engine {}\n" },
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: null,
    });
    for (const [key, content] of first.fs.files) second.fs.set(key, content);
    second.fs.list = [
      {
        path: abs("src/b.ts"),
        rel: "src/b.ts",
        size: "export class Engine {}\n".length,
        mtimeMs: 2,
      },
    ];

    const result = await runIndexGeneration({
      workspaceRoot: root,
      mode: "incremental",
      options: { memoryFiles: second.memoryFiles },
      deps: second.deps,
    });

    expect(result.removed).toContain(`${INDEX_DIR}/modules/src/a.ts.md`);
    expect(second.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`))).toBeNull();
    expect(second.fs.get(abs(`${INDEX_DIR}/modules/src/b.ts.md`))).not.toBeNull();
    const manifest = parseManifest(second.fs.get(abs(INDEX_MANIFEST)));
    if (manifest.ok) {
      expect(manifest.manifest.modules.map((m) => m.id)).toEqual(["src/b.ts"]);
    }
  });

  it("reconciles stale directory-level cards after switching to file-level", async () => {
    const legacyManifest = {
      version: 1,
      generatedAt: "2026-01-01T00:00:00.000Z",
      model: null,
      inputFingerprint: "legacy-directory-index",
      modules: [
        { id: "(root)", path: "(root)", hash: "h0" },
        { id: "src", path: "src", hash: "h1" },
        { id: "docs", path: "docs", hash: "h2" },
      ],
      aliases: {},
      stats: { tokens: 0, calls: 0, cacheHitRate: 0, incomplete: false },
    };
    const s = scene({
      files: {
        "src/a.ts": "export function run(): void {}\n",
        "docs/readme.md": "# Guide\n",
      },
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: null,
    });
    s.fs.set(abs(INDEX_MANIFEST), JSON.stringify(legacyManifest, null, 2));
    s.fs.set(abs(`${INDEX_DIR}/modules/(root).md`), "# legacy root card\n");
    s.fs.set(abs(`${INDEX_DIR}/modules/src.md`), "# legacy src card\n");
    s.fs.set(abs(`${INDEX_DIR}/modules/docs.md`), "# legacy docs card\n");
    s.fs.set(abs(`${INDEX_DIR}/modules/orphan.md`), "# orphan card, not in any manifest\n");

    const result = await runIndexGeneration({
      workspaceRoot: root,
      mode: "incremental",
      options: { memoryFiles: s.memoryFiles },
      deps: s.deps,
    });

    expect(result.degraded).toBe(true);
    expect(result.removed).toContain(`${INDEX_DIR}/modules/src.md`);
    expect(result.removed).toContain(`${INDEX_DIR}/modules/docs.md`);
    expect(result.removed).toContain(`${INDEX_DIR}/modules/(root).md`);
    expect(result.removed).toContain(`${INDEX_DIR}/modules/orphan.md`);
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src.md`))).toBeNull();
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/docs.md`))).toBeNull();
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/orphan.md`))).toBeNull();
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`))).toContain("Path: src/a.ts");
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/docs/readme.md.md`))).toContain(
      "Path: docs/readme.md",
    );
    // Nothing outside .iflow/index/ was touched.
    expect(s.fs.get(abs("src/a.ts"))).toBe("export function run(): void {}\n");
    const manifest = parseManifest(s.fs.get(abs(INDEX_MANIFEST)));
    if (manifest.ok) {
      expect(manifest.manifest.modules.map((m) => m.id)).toEqual([
        "docs/readme.md",
        "src/a.ts",
      ]);
    }
  });

  it("stays zero-write on a second incremental run with unchanged files", async () => {
    const files: Record<string, string> = {
      "src/a.ts": "export function run(): void {}\n",
      "src/b.ts": "export class Engine {}\n",
    };
    const first = scene({ files, memory: { "AGENTS.md": "# 项目记忆\n" }, complete: null });
    await runFull(first);

    const second = scene({ files, memory: { "AGENTS.md": "# 项目记忆\n" }, complete: null });
    for (const [key, content] of first.fs.files) second.fs.set(key, content);
    second.fs.list = Object.entries(files).map(([rel, content]) => ({
      path: abs(rel),
      rel,
      size: content.length,
      mtimeMs: 2,
    }));
    const opts = { workspaceRoot: root, mode: "incremental" as const, options: { memoryFiles: second.memoryFiles }, deps: second.deps };
    await runIndexGeneration(opts);
    const writesAfterFirst = second.fs.writes.length;
    const manifestAfterFirst = second.fs.get(abs(INDEX_MANIFEST));

    const again = await runIndexGeneration(opts);
    expect(again.written).toEqual([]);
    expect(second.fs.writes.length).toBe(writesAfterFirst);
    expect(second.fs.get(abs(INDEX_MANIFEST))).toBe(manifestAfterFirst);
  });

  it("keeps the first incremental run byte-identical when nothing changed", async () => {
    // Reproduces the smoke defect: the full run records cacheHitRate 0 in the
    // manifest, the first no-op incremental run computes 1, and the stats drift
    // used to rewrite the manifest despite "zero diff is mandatory".
    const files: Record<string, string> = {
      "src/a.ts": "export function run(): void {}\n",
      "src/b.ts": "export class Engine {}\n",
    };
    const first = scene({
      files,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({ text: fullEnvelope(["src/a.ts", "src/b.ts"]), reason: "complete" }),
    });
    const full = await runFull(first);
    expect(full.calls).toBe(1);
    const manifestAfterFull = first.fs.get(abs(INDEX_MANIFEST));
    const cardAfterFull = first.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`));

    const second = scene({
      files,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({
        text: JSON.stringify({ upsertCards: [], removePaths: [] }),
        reason: "complete",
      }),
    });
    for (const [key, content] of first.fs.files) second.fs.set(key, content);
    second.fs.list = Object.entries(files).map(([rel, content]) => ({
      path: abs(rel),
      rel,
      size: content.length,
      mtimeMs: 2,
    }));

    const incremental = await runIndexGeneration({
      workspaceRoot: root,
      mode: "incremental",
      options: { memoryFiles: second.memoryFiles },
      deps: second.deps,
    });

    expect(incremental.mode).toBe("incremental");
    expect(incremental.degraded).toBe(false);
    // Zero diff sends no request at all (new batching semantics).
    expect(incremental.calls).toBe(0);
    expect(incremental.cacheHitRate).toBe(1); // reported, not written
    expect(incremental.written).toEqual([]);
    expect(incremental.removed).toEqual([]);
    expect(second.fs.writes).toEqual([]);
    expect(second.fs.get(abs(INDEX_MANIFEST))).toBe(manifestAfterFull);
    expect(second.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`))).toBe(cardAfterFull);
  });
});

describe("init-index service: degradation and envelope parsing", () => {
  it("falls back to a static skeleton with incomplete marked on LLM failure", async () => {
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({ text: "", reason: "failed" }),
    });
    const result = await runFull(s);

    expect(result.degraded).toBe(true);
    expect(result.degradationReason).toBeTruthy();
    expect(result.files).toContain(`${INDEX_DIR}/incomplete.md`);
    expect(s.fs.get(abs(`${INDEX_DIR}/symbols.md`))).toContain("run");
    expect(s.fs.get(abs(`${INDEX_DIR}/symbols.md`))).toContain("Engine");
    expect(s.fs.get(abs(INDEX_ROOT_CARD))).toContain("`modules/src/a.ts.md`");
    const manifest = parseManifest(s.fs.get(abs(INDEX_MANIFEST)));
    if (manifest.ok) expect(manifest.manifest.stats.incomplete).toBe(true);
  });

  it("degrades when no completion seam is provided (no credentials)", async () => {
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n" },
    });
    const result = await runFull(s);
    expect(result.degraded).toBe(true);
    expect(result.calls).toBe(0);
    expect(s.fs.get(abs(`${INDEX_DIR}/symbols.md`))).toContain("run");
  });

  it("accepts a ```json fenced envelope but rejects invalid JSON", async () => {
    const fenced = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({ text: fullEnvelope(FILE_IDS, true), reason: "complete" }),
    });
    expect((await runFull(fenced)).degraded).toBe(false);
    expect(fenced.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`))).toContain("LLM summary");

    const broken = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({ text: "```json\n{not valid json\n```", reason: "complete" }),
    });
    expect((await runFull(broken)).degraded).toBe(true);
  });

  it("rejects malformed envelopes, unknown keys and undeclared fields", () => {
    expect(parseIndexEnvelope("{}", "full")).toMatchObject({ ok: false });
    expect(
      parseIndexEnvelope(
        JSON.stringify({ root: "r", moduleCards: "not-an-array", symbols: "s", deps: "d" }),
        "full",
      ),
    ).toMatchObject({ ok: false, reason: "invalid-moduleCards" });
    expect(
      parseIndexEnvelope(
        JSON.stringify({ root: "r", moduleCards: [], symbols: "s", deps: "d", a: 1, b: 2, c: 3 }),
        "full",
      ),
    ).toMatchObject({ ok: false, reason: "too-many-unknown-keys" });
    expect(
      parseIndexEnvelope(
        JSON.stringify({ upsertCards: [], removePaths: [], root: "r", unexpected: "x" }),
        "incremental",
      ),
    ).toMatchObject({ ok: true });
  });

  it("accepts a full envelope without symbols/deps and never treats them as overrides", () => {
    const parsed = parseIndexEnvelope(
      JSON.stringify({ root: "# Project Index\n\n## Modules\n", moduleCards: [] }),
      "full",
    );
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.envelope.symbols).toBeNull();
      expect(parsed.envelope.deps).toBeNull();
      expect(parsed.envelope.overrides.has("symbols")).toBe(false);
      expect(parsed.envelope.overrides.has("deps")).toBe(false);
      expect(parsed.envelope.overrides.has("root")).toBe(true);
    }

    const legacy = parseIndexEnvelope(
      JSON.stringify({ root: "r", moduleCards: [], symbols: "s", deps: "d" }),
      "full",
    );
    expect(legacy.ok).toBe(true);
    if (legacy.ok) {
      expect(legacy.envelope.symbols).toBeNull();
      expect(legacy.envelope.deps).toBeNull();
      expect(legacy.envelope.overrides.has("symbols")).toBe(false);
      expect(legacy.envelope.overrides.has("deps")).toBe(false);
    }
  });

  it("falls back a blank model card to the static skeleton and marks incomplete", async () => {
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => {
        const body = JSON.parse(fullEnvelope(FILE_IDS)) as {
          upsertCards: Array<{ path: string; content: string }>;
        };
        const target = body.upsertCards.find((card) => card.path === "modules/src/a.ts.md");
        if (target) target.content = "  \n\t ";
        return { text: JSON.stringify(body), reason: "complete" };
      },
    });
    const result = await runFull(s);

    expect(result.degraded).toBe(true);
    expect(result.degradationReason).toContain("空卡片");
    const blanked = s.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`)) ?? "";
    expect(blanked).toContain("Path: src/a.ts");
    expect(blanked).toContain("## Key Exports");
    expect(blanked).not.toContain("LLM summary");
    // Other cards keep their model-written content.
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/b.ts.md`))).toContain("LLM summary for src/b.ts");
    expect(s.fs.get(abs(`${INDEX_DIR}/incomplete.md`))).not.toBeNull();
    const manifest = parseManifest(s.fs.get(abs(INDEX_MANIFEST)));
    if (manifest.ok) expect(manifest.manifest.stats.incomplete).toBe(true);
  });

  it("keeps a parseable envelope on timeout but marks the result incomplete", async () => {
    // F4 decision: a structurally valid envelope is complete enough to keep;
    // missing cards already fall back to static per file, so we preserve the
    // model work and flag it rather than throwing it all away.
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({ text: fullEnvelope(FILE_IDS), reason: "timeout" }),
    });
    const result = await runFull(s);

    expect(result.calls).toBe(1);
    expect(result.degraded).toBe(true);
    expect(result.degradationReason).toContain("超时");
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`))).toContain("LLM summary for src/a.ts");
    expect(s.fs.get(abs(`${INDEX_DIR}/incomplete.md`))).not.toBeNull();
    const manifest = parseManifest(s.fs.get(abs(INDEX_MANIFEST)));
    if (manifest.ok) expect(manifest.manifest.stats.incomplete).toBe(true);
  });
});

describe("init-index service: path safety", () => {
  it("validates card paths and rejects traversal / absolute paths", () => {
    expect(validateIndexCardPath("modules/src/a.ts.md")).toBe(
      `${INDEX_DIR}/modules/src/a.ts.md`,
    );
    expect(validateIndexCardPath("modules/../evil.md")).toBeNull();
    expect(validateIndexCardPath("../evil.md")).toBeNull();
    expect(validateIndexCardPath("/etc/passwd")).toBeNull();
    expect(validateIndexCardPath("C:\\evil.md")).toBeNull();
    expect(validateIndexCardPath("root.md")).toBeNull();
    expect(() => resolveIndexPath(root, `${INDEX_DIR}/../evil.md`)).toThrow();
    expect(resolveIndexPath(root, `${INDEX_DIR}/root.md`)).toBe(abs(`${INDEX_DIR}/root.md`));
  });

  it("round-trips card paths for nested / spaced / non-ASCII source files", async () => {
    const files: Record<string, string> = {
      "src/a/b c.ts": "export const x = 1;\n",
      "src/中文/文档.ts": "export const y = 2;\n",
    };
    const ids = Object.keys(files).map((p) => makeModuleId(p));
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => ({ text: fullEnvelope(ids), reason: "complete" }),
    });
    const result = await runFull(s);
    expect(result.degraded).toBe(false);

    const manifest = parseManifest(s.fs.get(abs(INDEX_MANIFEST)));
    expect(manifest.ok).toBe(true);
    if (!manifest.ok) return;
    for (const sourcePath of Object.keys(files)) {
      const id = makeModuleId(sourcePath);
      const cardRel = `${INDEX_DIR}/modules/${id}.md`;
      // model-emitted path -> on-disk card path -> absolute path
      expect(validateIndexCardPath(`modules/${id}.md`)).toBe(cardRel);
      expect(resolveIndexPath(root, cardRel)).toBe(abs(cardRel));
      // the LLM card actually lands at the mapped path
      expect(result.files).toContain(cardRel);
      expect(s.fs.get(abs(cardRel))).toContain(`LLM summary for ${id}`);
      // manifest keeps the original source path; id round-trips back to it
      const entry = manifest.manifest.modules.find((m) => m.path === sourcePath);
      expect(entry).toBeDefined();
      if (!entry) continue;
      expect(entry.id).toBe(id);
      expect(makeModuleId(entry.path)).toBe(id);
    }
    // `..` can never escape the index fence
    expect(validateIndexCardPath("modules/../../evil.md")).toBeNull();
    expect(() => resolveIndexPath(root, `${INDEX_DIR}/modules/../../evil.md`)).toThrow();
  });

  it("degrades instead of writing outside the index on a hostile envelope", async () => {
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({
        text: JSON.stringify({
          upsertCards: [{ path: "modules/../../evil.md", content: "pwned" }],
          removePaths: [],
        }),
        reason: "complete",
      }),
    });
    await runIndexGeneration({
      workspaceRoot: root,
      mode: "full",
      options: { memoryFiles: s.memoryFiles, forceFull: true },
      deps: s.deps,
    });
    expect(s.fs.get(abs("evil.md"))).toBeNull();
    expect(s.fs.get(abs("../evil.md"))).toBeNull();
  });
});

describe("init-index service: reasoning salvage diagnostics", () => {
  it("counts a salvaged accepted batch without degrading the run", async () => {
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => ({
        text: fullEnvelope(FILE_IDS),
        reason: "complete",
        salvagedFromReasoning: true,
      }),
    });
    const result = await runFull(s);
    // The text already passed `parseIndexEnvelope`: salvage is a valid answer,
    // never a degradation signal.
    expect(result.degraded).toBe(false);
    expect(result.degradationReason).toBeNull();
    expect(result.failedBatches).toBe(0);
    expect(result.successfulBatches).toBe(result.batches);
    expect(result.salvagedBatches).toBe(result.batches);
    expect(result.salvagedBatches).toBeGreaterThan(0);
  });
});

describe("init-index service: per-card path tolerance", () => {
  it("maps a card missing the source extension to its .ts file and keeps every card", async () => {
    const files: Record<string, string> = {
      "src/mod16.ts": "export function mod16(): void {}\n",
      "src/ok.ts": "export function ok(): void {}\n",
    };
    const ids = Object.keys(files).map((rel) => makeModuleId(rel));
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => {
        const body = JSON.parse(fullEnvelope(ids)) as {
          upsertCards: Array<{ path: string; content: string }>;
        };
        const drifted = body.upsertCards.find((card) => card.path === "modules/src/mod16.ts.md");
        if (drifted) drifted.path = "modules/src/mod16.md"; // missing `.ts`
        return { text: JSON.stringify(body), reason: "complete" };
      },
    });
    const result = await runFull(s);

    expect(result.calls).toBe(1);
    expect(result.failedBatches).toBe(0);
    expect(result.degraded).toBe(false);
    expect(result.staticRetainedFiles).toEqual([]);
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/mod16.ts.md`))).toContain(
      "LLM summary for src/mod16.ts",
    );
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/ok.ts.md`))).toContain(
      "LLM summary for src/ok.ts",
    );
    expect(s.fs.get(abs(`${INDEX_DIR}/incomplete.md`))).toBeNull();
  });

  it("accepts case-insensitive card paths and bare repo-relative source paths", async () => {
    const files: Record<string, string> = {
      "src/A.ts": "export const A = 1;\n",
      "src/b.ts": "export const b = 2;\n",
    };
    const ids = Object.keys(files).map((rel) => makeModuleId(rel));
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => {
        const body = JSON.parse(fullEnvelope(ids)) as {
          upsertCards: Array<{ path: string; content: string }>;
        };
        const upper = body.upsertCards.find((card) => card.path === "modules/src/a.ts.md");
        if (upper) upper.path = "modules/SRC/A.TS.MD";
        const bare = body.upsertCards.find((card) => card.path === "modules/src/b.ts.md");
        if (bare) bare.path = "src/b.ts";
        return { text: JSON.stringify(body), reason: "complete" };
      },
    });
    const result = await runFull(s);

    expect(result.failedBatches).toBe(0);
    expect(result.degraded).toBe(false);
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`))).toContain(
      "LLM summary for src/a.ts",
    );
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/b.ts.md`))).toContain(
      "LLM summary for src/b.ts",
    );
  });

  it("drops an ambiguous card without failing the batch or writing a guessed path", async () => {
    const files: Record<string, string> = {
      "a.ts": "export const a = 1;\n",
      "a.js": "export const j = 2;\n",
    };
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => ({
        text: JSON.stringify({
          upsertCards: [{ path: "modules/a.md", content: "LLM summary for a" }],
          removePaths: [],
        }),
        reason: "complete",
      }),
    });
    const result = await runFull(s);

    expect(result.failedBatches).toBe(0);
    expect(result.degraded).toBe(true);
    expect(result.degradationReason).toContain("丢弃");
    expect(result.staticRetainedFiles).toEqual(["a.js", "a.ts"]);
    for (const rel of ["a.ts", "a.js"]) {
      const card = s.fs.get(abs(`${INDEX_DIR}/modules/${rel}.md`)) ?? "";
      expect(card).toContain(`Path: ${rel}`);
      expect(card).not.toContain("LLM summary");
    }
    // No card is written at the ambiguous path itself.
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/a.md`))).toBeNull();
  });

  it("keeps a legal card while dropping a traversal card without writing it", async () => {
    const files: Record<string, string> = {
      "src/a.ts": "export const a = 1;\n",
      "src/b.ts": "export const b = 2;\n",
    };
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => ({
        text: JSON.stringify({
          upsertCards: [
            { path: "../evil.md", content: "pwned" },
            { path: "modules/src/b.ts.md", content: frasCard("src/b.ts", "LLM summary for b") },
          ],
          removePaths: [],
        }),
        reason: "complete",
      }),
    });
    const result = await runFull(s);

    expect(result.failedBatches).toBe(0);
    expect(result.degraded).toBe(true);
    expect(result.staticRetainedFiles).toEqual(["src/a.ts"]);
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/b.ts.md`))).toContain("LLM summary for b");
    const staticA = s.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`)) ?? "";
    expect(staticA).toContain("Path: src/a.ts");
    expect(staticA).not.toContain("LLM summary");
    expect(s.fs.get(abs("evil.md"))).toBeNull();
    expect(s.fs.get(abs("../evil.md"))).toBeNull();
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/../evil.md`))).toBeNull();
  });
});

describe("init-index service: managed pointer block", () => {
  it("appends, reads, replaces and removes only its own block", () => {
    const base = "# 项目记忆\n\n## 约定\n\n- keep me\n";
    const added = setManagedIndexBlock(base, [INDEX_POINTER]);
    expect(added).toContain(INDEX_MANAGED_START);
    expect(added).toContain(INDEX_MANAGED_END);
    expect(added).toContain(`@${INDEX_POINTER}`);
    expect(added).toContain("- keep me");
    expect(readManagedIndexPointers(added)).toEqual([INDEX_POINTER]);

    const replaced = setManagedIndexBlock(added, [INDEX_POINTER, "docs/readme.md"]);
    expect(replaced.match(new RegExp(INDEX_MANAGED_START, "g"))).toHaveLength(1);
    expect(readManagedIndexPointers(replaced)).toEqual([INDEX_POINTER, "docs/readme.md"]);

    const removed = setManagedIndexBlock(replaced, []);
    expect(removed).not.toContain(INDEX_MANAGED_START);
    expect(removed).toContain("- keep me");
  });

  it("deduplicates the pointer across multiple memory files and can remove it", async () => {
    const fs = new FakeIndexFs();
    const withPointer = (prefix: string): string =>
      `${prefix}\n\n${INDEX_MANAGED_START}\n## Project Index\n@${INDEX_POINTER}\n${INDEX_MANAGED_END}\n`;
    fs.set(abs("AGENTS.md"), withPointer("# 主记忆"));
    fs.set(abs("docs/IFLOW.md"), withPointer("# 子目录记忆"));
    const files = [abs("AGENTS.md"), abs("docs/IFLOW.md")];

    const ensured = await applyIndexPointers(root, files, fs, true);
    expect(ensured).toEqual(["docs/IFLOW.md"]);
    expect(fs.get(abs("AGENTS.md"))).toContain(INDEX_MANAGED_START);
    expect(fs.get(abs("docs/IFLOW.md"))).not.toContain(INDEX_MANAGED_START);

    const removed = await applyIndexPointers(root, files, fs, false);
    expect(removed).toContain("AGENTS.md");
    expect(fs.get(abs("AGENTS.md"))).not.toContain(INDEX_MANAGED_START);
  });

  it("does not create a fallback memory file from contextFileName", async () => {
    const s = scene({ files: SOURCE_FILES, complete: null, memory: {} });
    await runIndexGeneration({
      workspaceRoot: root,
      mode: "full",
      options: { memoryFiles: [], contextFileName: "CLAUDE.md" },
      deps: s.deps,
    });
    // A fabricated memory file blocks the child session's later merge
    // (untracked file would be covered), so neither the custom name nor the
    // hardcoded AGENTS.md may be created out of thin air.
    expect(s.fs.get(abs("CLAUDE.md"))).toBeNull();
    expect(s.fs.get(abs("AGENTS.md"))).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// No placeholder memory files: the host may only inject its managed block into
// an EXISTING, NON-EMPTY project memory file. Creating (or rewriting) an empty
// AGENTS.md blocks the child session's later `git merge --no-ff` because the
// untracked file in the main workspace would be overwritten.
// ---------------------------------------------------------------------------

describe("init-index service: never creates placeholder memory files", () => {
  it("creates no AGENTS.md at all when the workspace has none", async () => {
    const s = scene({ files: SOURCE_FILES, complete: null, memory: {} });
    const result = await runFull(s);

    // Index output is written normally.
    expect(result.files).toContain(INDEX_MANIFEST);
    expect(result.files).toContain(INDEX_ROOT_CARD);
    expect(s.fs.get(abs(INDEX_ROOT_CARD))).not.toBeNull();
    expect(s.fs.get(abs(INDEX_MANIFEST))).not.toBeNull();
    // But no memory placeholder is fabricated.
    expect(s.fs.get(abs("AGENTS.md"))).toBeNull();
    expect(result.injectedMemoryFiles).toEqual([]);
    expect(result.written).not.toContain("AGENTS.md");
  });

  it("injects the managed block into an existing non-empty AGENTS.md and stays idempotent", async () => {
    const original = "# 项目记忆\n\n## 约定\n\n- keep me\n";
    const s = scene({ files: SOURCE_FILES, complete: null, memory: { "AGENTS.md": original } });
    const first = await runFull(s);
    expect(first.injectedMemoryFiles).toEqual(["AGENTS.md"]);
    const injected = s.fs.get(abs("AGENTS.md")) ?? "";
    expect(injected).toContain(INDEX_MANAGED_START);
    expect(injected).toContain(`@${INDEX_POINTER}`);
    expect(injected).toContain("- keep me");

    const second = await runFull(s);
    expect(second.injectedMemoryFiles).toEqual([]);
    expect(s.fs.get(abs("AGENTS.md"))).toBe(injected);
  });

  it("leaves a pre-existing 0-byte AGENTS.md byte-for-byte unchanged", async () => {
    const s = scene({ files: SOURCE_FILES, complete: null, memory: { "AGENTS.md": "" } });
    const first = await runFull(s);
    expect(s.fs.get(abs("AGENTS.md"))).toBe("");
    expect(first.injectedMemoryFiles).toEqual([]);
    expect(first.written).not.toContain("AGENTS.md");
    // Index output is still produced.
    expect(s.fs.get(abs(INDEX_MANIFEST))).not.toBeNull();

    const second = await runFull(s);
    expect(second.injectedMemoryFiles).toEqual([]);
    expect(s.fs.get(abs("AGENTS.md"))).toBe("");
  });

  it("reports a pre-existing 0-byte AGENTS.md as deferred so the host can re-inject later", async () => {
    const s = scene({ files: SOURCE_FILES, complete: null, memory: { "AGENTS.md": "" } });
    const first = await runFull(s);
    // The skip was previously silent → pendingIndexInjectionRoot was never
    // registered → a child's later write never got the managed pointer.
    expect(first.skippedInjectionFiles).toEqual(["AGENTS.md"]);
    expect(first.injectedMemoryFiles).toEqual([]);
    expect(s.fs.get(abs("AGENTS.md"))).toBe("");
  });
});

// ---------------------------------------------------------------------------
// Single-writer gate: /init must not inject the managed pointer into a memory
// file owned by a running super task (the child writes the same path in its
// worktree; the merge would be skipped on overlap). Dirty files are no longer
// gated — setManagedIndexBlock is idempotent — so this suite exercises the
// gate seam itself (the super lock) rather than a dirty-file condition.
// ---------------------------------------------------------------------------

describe("init-index service: single-writer injection gate", () => {
  const SRC = { "src/a.ts": "export function run(): void {}\n" };

  it("writes the index but leaves AGENTS.md untouched while a task runs, then injects once and is idempotent", async () => {
    const original = "# 项目记忆\n\n## 约定\n\n- keep me\n";
    const s = scene({ files: SRC, memory: { "AGENTS.md": original }, complete: null });

    // Simulate a running super task: the gate refuses every memory file.
    let running = true;
    s.deps.canInjectPointer = () => !running;
    const first = await runIndexGeneration({
      workspaceRoot: root, mode: "full", options: {}, deps: s.deps,
    });
    // Static-first: the index itself is written normally.
    expect(first.written).toContain(`${INDEX_DIR}/root.md`);
    expect(first.injectedMemoryFiles).toEqual([]);
    expect(first.skippedInjectionFiles).toEqual(["AGENTS.md"]);
    expect(s.fs.get(abs("AGENTS.md"))).toBe(original);

    // Task settles: the deferred injection sees an open gate.
    running = false;
    const second = await runIndexGeneration({
      workspaceRoot: root, mode: "full", options: {}, deps: s.deps,
    });
    expect(second.injectedMemoryFiles).toEqual(["AGENTS.md"]);
    const injected = s.fs.get(abs("AGENTS.md")) ?? "";
    expect(injected).toContain(`@${INDEX_POINTER}`);
    expect(injected).toContain("- keep me");
    expect(injected.match(new RegExp(INDEX_MANAGED_START, "g"))).toHaveLength(1);

    // Another run must be byte-identical (no duplicate insertion).
    const third = await runIndexGeneration({
      workspaceRoot: root, mode: "full", options: {}, deps: s.deps,
    });
    expect(third.injectedMemoryFiles).toEqual([]);
    expect(s.fs.get(abs("AGENTS.md"))).toBe(injected);
  });

  it("skips a gated memory file (super lock) but still injects an open one, preserving all original sections", async () => {
    const original = "# 项目记忆\n\n## Key A\n\n- a: 1\n\n## Key B\n\n- b: 2\n";
    const s = scene({
      files: SRC,
      memory: { "AGENTS.md": original, "CLAUDE.md": "# clean\n" },
      complete: null,
    });
    s.deps.canInjectPointer = (absPath) => !absPath.endsWith("AGENTS.md");
    const result = await runIndexGeneration({
      workspaceRoot: root, mode: "full", options: { memoryFiles: s.memoryFiles }, deps: s.deps,
    });
    expect(result.injectedMemoryFiles).toEqual(["CLAUDE.md"]);
    expect(result.skippedInjectionFiles).toEqual(["AGENTS.md"]);
    // The gated file is byte-for-byte untouched — no key/section lost.
    expect(s.fs.get(abs("AGENTS.md"))).toBe(original);
    expect(s.fs.get(abs("AGENTS.md"))).toContain("## Key A");
    expect(s.fs.get(abs("AGENTS.md"))).toContain("## Key B");
    expect(s.fs.get(abs("CLAUDE.md"))).toContain(`@${INDEX_POINTER}`);
  });

  it("reports no skipped file when no memory file exists, and still creates no placeholder", async () => {
    const s = scene({ files: SRC, memory: {}, complete: null });
    s.deps.canInjectPointer = () => false;
    const result = await runIndexGeneration({
      workspaceRoot: root, mode: "full", options: {}, deps: s.deps,
    });
    expect(result.injectedMemoryFiles).toEqual([]);
    // No real file was gated — the fabricated fallback name must not leak into
    // the report and trigger a "will re-inject later" log on the host.
    expect(result.skippedInjectionFiles).toEqual([]);
    expect(s.fs.get(abs("AGENTS.md"))).toBeNull();
    expect(result.written).toContain(`${INDEX_DIR}/root.md`);
  });
});

describe("init-index service: file filtering and token budget", () => {
  it("filters default-excluded and binary files", () => {
    const rules = compileIgnoreRules([
      "node_modules/",
      "dist/",
      ".iflow/",
      "**/*.log",
      "generated/",
      "!generated/keep.ts",
    ]);
    const files = filterIndexFiles(
      [
        { path: "a", rel: "src/a.ts" },
        { path: "b", rel: "node_modules/pkg/a.ts" },
        { path: "c", rel: "webview/dist/index.js" },
        { path: "d", rel: ".iflow/index/root.md" },
        { path: "e", rel: "debug.log" },
        { path: "f", rel: "logo.png" },
        { path: "g", rel: "generated/skip.ts" },
        { path: "h", rel: "generated/keep.ts" },
      ],
      rules,
    );
    expect(files.map((file) => file.rel)).toEqual(["generated/keep.ts", "src/a.ts"]);
  });

  it("marks degradation and budget overflow with an inflated tokenizer", async () => {
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({ text: fullEnvelope(FILE_IDS), reason: "complete" }),
      tokenizer: () => 999_999,
    });
    const result = await runFull(s);
    expect(result.degraded).toBe(true);
    expect(result.budget.withinBudget).toBe(false);
    expect(result.budget.estimate).toBe(result.tokens);
    expect(result.files).toContain(`${INDEX_DIR}/incomplete.md`);
    const manifest = parseManifest(s.fs.get(abs(INDEX_MANIFEST)));
    if (manifest.ok) expect(manifest.manifest.stats.incomplete).toBe(true);
  });

  it("reports root-injected tokens (cross-round comparable), not the on-disk total", async () => {
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({ text: fullEnvelope(FILE_IDS), reason: "complete" }),
    });
    const result = await runFull(s);
    const rootText = s.fs.get(abs(INDEX_ROOT_CARD)) ?? "";
    expect(result.tokens).toBe(estimateIndexTokens(rootText));
    expect(result.rootTokens).toBe(result.tokens);
    expect(result.budget.estimate).toBe(result.tokens);
    expect(result.budget.kind).toBe("rootIndex");
    // On-disk cards are informational and excluded from all budget checks.
    expect(result.cardTokensTotal).toBeGreaterThan(0);
  });

  it("reports comparable tokens across a no-op incremental run", async () => {
    // `tokens` reports the root index actually injected. A no-op incremental
    // run does not rewrite root.md, so the service must read it back from disk
    // instead of reporting 0; two consecutive no-op runs stay identical.
    const tokenizer = (text: string): number => text.length;
    const files: Record<string, string> = {
      "src/a.ts": "export function run(): void {}\n",
      "src/b.ts": "export class Engine {}\n",
    };
    const first = scene({
      files,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({ text: fullEnvelope(["src/a.ts", "src/b.ts"]), reason: "complete" }),
      tokenizer,
    });
    const full = await runFull(first);
    expect(full.degraded).toBe(false);

    const second = scene({
      files,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({
        text: JSON.stringify({ upsertCards: [], removePaths: [] }),
        reason: "complete",
      }),
      tokenizer,
    });
    for (const [key, content] of first.fs.files) second.fs.set(key, content);
    second.fs.list = Object.entries(files).map(([rel, content]) => ({
      path: abs(rel),
      rel,
      size: content.length,
      mtimeMs: 2,
    }));

    const incrementalOpts = {
      workspaceRoot: root,
      mode: "incremental" as const,
      options: { memoryFiles: second.memoryFiles },
      deps: second.deps,
    };
    const incremental = await runIndexGeneration(incrementalOpts);
    expect(incremental.written).toEqual([]);
    expect(incremental.tokens).toBe(full.tokens);
    expect(incremental.rootTokens).toBe(incremental.tokens);
    const diskRoot = second.fs.get(abs(INDEX_ROOT_CARD)) ?? "";
    expect(incremental.tokens).toBe(estimateIndexTokens(diskRoot, tokenizer));

    const again = await runIndexGeneration(incrementalOpts);
    expect(again.written).toEqual([]);
    expect(again.tokens).toBe(full.tokens);
    expect(again.tokens).toBe(
      estimateIndexTokens(second.fs.get(abs(INDEX_ROOT_CARD)) ?? "", tokenizer),
    );
  });

  it("recomputes root tokens after a root-budget overflow", async () => {
    // A length-based tokenizer makes the root exceed a tiny budget; grouping
    // is the deterministic fallback and `tokens` must follow the final root.
    const tokenizer = (text: string): number => text.length;
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({ text: fullEnvelope(FILE_IDS), reason: "complete" }),
      tokenizer,
    });
    const result = await runIndexGeneration({
      workspaceRoot: root,
      mode: "full",
      options: { memoryFiles: s.memoryFiles, indexOutputBudget: 1 },
      deps: s.deps,
    });

    expect(result.degraded).toBe(true);
    expect(result.budget.withinBudget).toBe(false);
    // Per-item semantics: root degradation must not discard accepted cards.
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`))).toContain("LLM summary for src/a.ts");
    const rootText = s.fs.get(abs(INDEX_ROOT_CARD)) ?? "";
    expect(result.tokens).toBe(estimateIndexTokens(rootText, tokenizer));
    expect(result.budget.estimate).toBe(result.tokens);
    expect(result.budgetExceeded.some((reason) => reason.kind === "rootIndex")).toBe(true);
  });

  it("exposes a VSCode adapter without touching the filesystem at import time", () => {
    expect(typeof createVscodeIndexFs).toBe("function");
    expect(typeof createVscodeIndexFs(root).listFiles).toBe("function");
    expect(typeof createVscodeIndexFs(root).listIndexFiles).toBe("function");
  });
});

describe("init-index service: static extraction", () => {
  it("extracts exported symbols and dependency edges", () => {
    const doc = {
      rel: "src/a.ts",
      text: [
        'import { b } from "./b.js";',
        "export function run(x: number): number { return x; }",
        "export class Engine {}",
        "export const VERSION = 1;",
        "const local = 2;",
        "",
      ].join("\n"),
    };
    const symbols = extractSymbols(doc);
    expect(symbols.map((s) => s.name).sort()).toEqual(["Engine", "VERSION", "run"]);
    expect(symbols.find((s) => s.name === "run")?.kind).toBe("function");
    const edges = extractDependencies(doc);
    expect(edges.map((edge) => edge.target)).toEqual(["./b.js"]);
  });

  it("ignores markdown prose that mentions `from \"...\"` (no bogus deps)", () => {
    const doc = {
      rel: "prompts/model-metadata.md",
      text: [
        "# Model metadata",
        '- name must be copied verbatim from "Model ids in the current API profile" (case and hyphens included).',
        'still output the id from the request list.',
      ].join("\n"),
    };
    expect(extractDependencies(doc)).toEqual([]);
  });

  it("keeps imports inside markdown fenced code blocks but not prose outside them", () => {
    const doc = {
      rel: "docs/example.md",
      text: [
        "# Example",
        'prose: copied verbatim from "Model ids in the current API profile"',
        "```ts",
        'import { a } from "./a.js";',
        'const b = require("react");',
        "```",
        'more prose: import "等待选择…"',
      ].join("\n"),
    };
    expect(extractDependencies(doc).map((edge) => edge.target)).toEqual(["./a.js", "react"]);
  });

  it("accepts specifier-shaped targets: relative / node: / scoped / bare / repo path", () => {
    const doc = {
      rel: "src/a.ts",
      text: [
        'import a from "./b.js";',
        'import c from "../../shared/url.js";',
        'import d from "node:fs/promises";',
        'import e from "@scope/pkg/sub";',
        'import f from "react";',
        'import g from "src/memory/x.js";',
      ].join("\n"),
    };
    expect(extractDependencies(doc).map((edge) => edge.target).sort()).toEqual(
      ["./b.js", "../../shared/url.js", "node:fs/promises", "@scope/pkg/sub", "react", "src/memory/x.js"].sort(),
    );
  });

  it("rejects specifier strings containing spaces or CJK characters", () => {
    const doc = {
      rel: "src/a.ts",
      text: [
        'import x from "Model ids in the current API profile";',
        'const y = require("等待选择…");',
        'import z from "Ask iFlow";',
      ].join("\n"),
    };
    expect(extractDependencies(doc)).toEqual([]);
  });

  it("extracts await import(\"./foo.js\") as a dependency edge", () => {
    const doc = {
      rel: "src/a.ts",
      text: ["const mod = await import(\"./foo.js\");"].join("\n"),
    };
    expect(extractDependencies(doc)).toEqual([
      { source: "src/a.ts", target: "./foo.js", evidence: "src/a.ts:1" },
    ]);
  });

  it("extracts import(\"../shared/x.js\") including type positions and .then() chains", () => {
    const doc = {
      rel: "src/panel/host.ts",
      text: [
        "const lazy: Promise<typeof import(\"../shared/x.js\")> = import(\"../shared/x.js\").then((m) => m);",
        "type Cfg = import(\"node:fs\").Stats;",
        "const tpl = import(`react`);",
      ].join("\n"),
    };
    expect(extractDependencies(doc).map((edge) => edge.target).sort()).toEqual(
      ["../shared/x.js", "node:fs", "react"].sort(),
    );
  });

  it("rejects dynamic import targets that are not valid module specifiers", () => {
    const doc = {
      rel: "src/a.ts",
      text: [
        "const a = import(\"Model ids in the current API profile\");",
        "const b = import('等待选择…');",
        "const c = import(\"Ask iFlow\");",
      ].join("\n"),
    };
    expect(extractDependencies(doc)).toEqual([]);
  });

  it("keeps both static and dynamic import edges in the same file", () => {
    const doc = {
      rel: "src/a.ts",
      text: [
        'import { helper } from "./helper.js";',
        'const lazy = await import("./lazy.js");',
        "export const value = helper;",
      ].join("\n"),
    };
    expect(extractDependencies(doc).map((edge) => edge.target)).toEqual(["./helper.js", "./lazy.js"]);
  });

  it("dedups a static and a dynamic import of the same target", () => {
    const doc = {
      rel: "src/a.ts",
      text: [
        'import { helper } from "./helper.js";',
        'const lazy = await import("./helper.js");',
      ].join("\n"),
    };
    expect(extractDependencies(doc).map((edge) => edge.target)).toEqual(["./helper.js"]);
  });

  it("captures multi-line dynamic import specifiers with the starting line as evidence", () => {
    const doc = {
      rel: "src/a.ts",
      text: [
        "// line 1",
        "const mod = await import(",
        '  "./multi.js"',
        ");",
      ].join("\n"),
    };
    expect(extractDependencies(doc)).toEqual([
      { source: "src/a.ts", target: "./multi.js", evidence: "src/a.ts:2" },
    ]);
  });

  it("only trusts dynamic imports inside markdown fenced code blocks", () => {
    const doc = {
      rel: "docs/example.md",
      text: [
        'prose: load it with import("./prose.js") lazily',
        "```ts",
        'const m = await import("./fenced.js");',
        "```",
      ].join("\n"),
    };
    expect(extractDependencies(doc).map((edge) => edge.target)).toEqual(["./fenced.js"]);
  });

  it("includes dynamic import lines in the enrichment outline", () => {
    const doc = {
      rel: "src/a.ts",
      text: [
        'import { a } from "./a.js";',
        'const lazy = await import("./lazy.js");',
        "export function run(): void {}",
      ].join("\n"),
    };
    const outline = buildEnrichmentOutline(doc);
    expect(outline).toContain('await import("./lazy.js")');
    expect(outline).toContain("- import ./lazy.js (src/a.ts:2)");
  });

  it("ignores import-like text inside comments, strings, templates and regexes", () => {
    const doc = {
      rel: "src/a.ts",
      text: [
        '// import "./fake.js"',
        '// const x = await import("./fake2.js");',
        '/* export { y } from "./fake3.js"; */',
        'const s = "import(\\"./fake4.js\\")";',
        "const t = `import(\"./fake5.js\")`;",
        'const r = /import\\("fake6"\\)/g;',
        'const real = await import("./real.js");',
      ].join("\n"),
    };
    expect(extractDependencies(doc)).toEqual([
      { source: "src/a.ts", target: "./real.js", evidence: "src/a.ts:7" },
    ]);
  });

  it("keeps real static and dynamic imports with precise line evidence", () => {
    const doc = {
      rel: "src/real.ts",
      text: [
        "export const head = 1;",
        'import { a } from "./a.js";',
        'const lazy = await import("./b.js");',
      ].join("\n"),
    };
    expect(extractDependencies(doc)).toEqual([
      { source: "src/real.ts", target: "./a.js", evidence: "src/real.ts:2" },
      { source: "src/real.ts", target: "./b.js", evidence: "src/real.ts:3" },
    ]);
  });

  it("handles multi-line static imports, type-only imports and re-exports", () => {
    const doc = {
      rel: "src/shapes.ts",
      text: [
        "import {",
        "  first,",
        "  second,",
        '} from "./multi.js";',
        'import type { Thing } from "./types.js";',
        'export { Thing } from "./types.js";',
        'export * from "./star.js";',
      ].join("\n"),
    };
    expect(extractDependencies(doc).map((edge) => edge.target)).toEqual([
      "./multi.js",
      "./star.js",
      "./types.js",
    ]);
    expect(extractDependencies(doc).find((e) => e.target === "./multi.js")?.evidence).toBe(
      "src/shapes.ts:1",
    );
  });

  it("still rejects non-specifier targets after lexing", () => {
    const doc = {
      rel: "src/a.ts",
      text: [
        'import x from "Model ids in the current API profile";',
        'const y = require("等待选择…");',
        'const z = import("Ask iFlow");',
      ].join("\n"),
    };
    expect(extractDependencies(doc)).toEqual([]);
  });

  it("does not promote commented-out or stringified imports to outline import lines", () => {
    const doc = {
      rel: "src/a.ts",
      text: [
        '// import { fake } from "./fake.js";',
        'const s = "import(\\"./fake2.js\\")";',
        'import { real } from "./real.js";',
      ].join("\n"),
    };
    const outline = buildEnrichmentOutline(doc);
    expect(outline).not.toContain("- import ./fake.js");
    expect(outline).not.toContain("- import ./fake2.js");
    expect(outline).toContain("- import ./real.js (src/a.ts:3)");
  });
});

// ---------------------------------------------------------------------------
// Arbitrary-scale batching (task: 任意规模分批生成)
// ---------------------------------------------------------------------------

/** Recover the batch's file list from the incremental template's change set. */
function batchIdsFromPrompt(prompt: string): string[] {
  const added = prompt.split("\n").find((line) => line.startsWith("added: ")) ?? "";
  return added
    .slice("added: ".length)
    .split(", ")
    .map((rel) => rel.trim())
    .filter(Boolean)
    .map((rel) => makeModuleId(rel));
}

/** Batch-aware completion: emits cards only for the files named in its prompt. */
function batchEnvelope(prompt: string): string {
  const ids = batchIdsFromPrompt(prompt);
  return JSON.stringify({
    upsertCards: ids.map((id) => ({
      path: `modules/${id}.md`,
      content: frasCard(id),
    })),
    removePaths: [],
  });
}

/** Minimal FRAS card for the 500-file cumulative-budget test: still four
 * headings, but no prose so 500 cards stay compact. */
function compactFrasCard(id: string): string {
  return [
    "## Responsibility",
    "- x",
    "## Coupled files",
    `- ${id}`,
    "## Contract",
    "- x",
    "## Invariants",
    `- ${id}`,
    "",
  ].join("\n");
}

/** FRAS card padded with ~400 ASCII chars (~100 heuristic tokens) so a
 * 100+ file run accumulates far beyond the retired 12K global cap. Each card
 * still stays under the 1K per-card limit and each 8-file batch under 8K. */
function paddedFrasCard(id: string): string {
  return [
    "## Responsibility",
    `- ${id} owns a deliberately long responsibility description used to push cumulative model output past the retired fixed budget. ${"lorem ipsum dolor sit amet ".repeat(12)}`,
    "## Coupled files",
    `- ${id}`,
    "## Contract",
    "- x",
    "## Invariants",
    `- ${id}`,
    "",
  ].join("\n");
}

/** Batch-aware completion that emits padded cards from `paddedFrasCard`. */
function paddedBatchEnvelope(prompt: string): string {
  const ids = batchIdsFromPrompt(prompt);
  return JSON.stringify({
    upsertCards: ids.map((id) => ({ path: `modules/${id}.md`, content: paddedFrasCard(id) })),
    removePaths: [],
  });
}

/** Compact fake cards so a 500-file scene stays under the separate 12K
 * cumulative budget — this test targets the removed "sum of all cards" rule. */
function compactBatchEnvelope(prompt: string): string {
  const ids = batchIdsFromPrompt(prompt);
  return JSON.stringify({
    upsertCards: ids.map((id) => ({ path: `modules/${id}.md`, content: compactFrasCard(id) })),
    removePaths: [],
  });
}

function manyFiles(count: number): Record<string, string> {
  const files: Record<string, string> = {};
  for (let i = 0; i < count; i++) {
    files[`src/f${String(i).padStart(3, "0")}.ts`] =
      `export function f${i}(): number { return ${i}; }\n`;
  }
  return files;
}

function runBatched(
  s: ReturnType<typeof scene>,
  extra: Partial<Parameters<typeof runIndexGeneration>[0]["options"]> = {},
  onBatch?: (p: EnrichmentBatchProgress) => void,
) {
  return runIndexGeneration({
    workspaceRoot: root,
    mode: "full",
    options: {
      memoryFiles: s.memoryFiles,
      indexOutputBudget: 1_000_000,
      ...extra,
    },
    deps: { ...s.deps, onBatch },
  });
}

describe("init-index service: arbitrary-size batching", () => {
  it("partitions 120 files into bounded batches, merges all cards and writes the manifest once", async () => {
    const files = manyFiles(120);
    const progress: EnrichmentBatchProgress[] = [];
    let active = 0;
    let peak = 0;
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => {
        active += 1;
        peak = Math.max(peak, active);
        await new Promise((resolve) => setTimeout(resolve, 3));
        const text = batchEnvelope(prompt);
        active -= 1;
        return { text, reason: "complete" };
      },
    });
    const result = await runBatched(s, { enrichConcurrency: 2 }, (p) => progress.push(p));

    expect(result.batches).toBe(Math.ceil(120 / ENRICH_BATCH_MAX_FILES));
    expect(result.calls).toBe(result.batches);
    expect(progress).toHaveLength(result.batches);
    for (const p of progress) {
      expect(p.files.length).toBeLessThanOrEqual(ENRICH_BATCH_MAX_FILES);
      expect(p.durationMs).toBeGreaterThanOrEqual(0);
    }
    expect(peak).toBeLessThanOrEqual(2);
    expect(result.successfulBatches).toBe(result.batches);
    expect(result.failedBatches).toBe(0);
    expect(result.degraded).toBe(false);

    const docs = Object.entries(files).map(([rel, text]) => ({ rel, text }));
    for (const batch of partitionEnrichmentBatches(docs)) {
      expect(batch.files.length).toBeLessThanOrEqual(ENRICH_BATCH_MAX_FILES);
      expect(batch.excerpts.length).toBeLessThanOrEqual(ENRICH_BATCH_MAX_CHARS);
      expect(batch.chars).toBe(batch.excerpts.length);
    }
    for (const rel of Object.keys(files)) {
      const id = makeModuleId(rel);
      expect(s.fs.get(abs(`${INDEX_DIR}/modules/${id}.md`))).toContain(`LLM summary for ${id}`);
    }
    const manifestWrites = s.fs.writes.filter(
      (write) => path.relative(root, write).replace(/\\/g, "/") === INDEX_MANIFEST,
    );
    expect(manifestWrites).toHaveLength(1);
  });

  it("completes every batch for a 100+ file repo without a global token-budget stop", async () => {
    const files = manyFiles(120); // 15 batches of 8
    const progress: EnrichmentBatchProgress[] = [];
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => ({ text: paddedBatchEnvelope(prompt), reason: "complete" }),
    });
    const result = await runBatched(s, { enrichConcurrency: 2 }, (p) => progress.push(p));

    expect(result.batches).toBe(Math.ceil(120 / ENRICH_BATCH_MAX_FILES));
    expect(result.calls).toBe(result.batches);
    // Cumulative accepted output genuinely exceeds the retired 12K global
    // cap, yet no batch is skipped — this is the regression the fixed cap
    // caused (most files left with a static skeleton only).
    expect(result.batchOutputTokens).toBeGreaterThan(INDEX_TOKEN_BUDGETS.enrichmentTotal);
    expect(result.successfulBatches).toBe(result.batches);
    expect(result.failedBatches).toBe(0);
    expect(result.enrichmentStopReason).toBeNull();
    expect(result.budgetExceeded.some((r) => r.kind === "enrichmentTotal")).toBe(false);
    expect(result.staticRetainedFiles).toEqual([]);
    expect(result.degraded).toBe(false);
    expect(progress).toHaveLength(result.batches);
    expect(progress.filter((p) => p.status === "budget")).toHaveLength(0);

    const manifest = parseManifest(s.fs.get(abs(INDEX_MANIFEST)) ?? "");
    expect(manifest.ok).toBe(true);
    if (manifest.ok) {
      expect(manifest.manifest.stats.batches).toBe(result.batches);
      expect(manifest.manifest.stats.completedBatches).toBe(result.batches);
      expect(manifest.manifest.stats.stopReason).toBeNull();
      expect(manifest.manifest.stats.incomplete).toBe(false);
    }
    for (const rel of Object.keys(files)) {
      expect(s.fs.get(abs(`${INDEX_DIR}/modules/${makeModuleId(rel)}.md`))).toBeTruthy();
    }
  });

  it("honors an explicit finite token budget when the caller opts in", async () => {
    const files = manyFiles(64); // 8 batches of 8
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => ({ text: paddedBatchEnvelope(prompt), reason: "complete" }),
    });
    const result = await runBatched(s, {
      enrichConcurrency: 1,
      enrichBatchFiles: 8,
      enrichmentTokenBudget: 2_000,
    });

    expect(result.batches).toBe(8);
    // A finite cap still stops dispatch early and records the reason.
    expect(result.calls).toBeLessThan(result.batches);
    expect(result.enrichmentStopReason).toBe("enrichmentTokenBudgetExceeded");
    expect(result.budgetExceeded.some((r) => r.kind === "enrichmentTotal")).toBe(true);
    expect(result.failedBatches).toBeGreaterThan(0);
    expect(result.degraded).toBe(true);
  });

  it("isolates a failed batch: other batches succeed, failed files stay static and no throw", async () => {
    const files = manyFiles(32);
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => {
        const ids = batchIdsFromPrompt(prompt);
        if (ids[0] === "src/f000.ts") throw new Error("batch boom");
        return { text: batchEnvelope(prompt), reason: "complete" };
      },
    });
    const result = await runBatched(s, { enrichConcurrency: 1, enrichBatchFiles: 8 });

    expect(result.batches).toBe(4);
    expect(result.failedBatches).toBe(1);
    expect(result.successfulBatches).toBe(3);
    expect(result.degraded).toBe(true);
    expect(result.degradationReason).toContain("batch boom");
    expect(result.staticRetainedFiles).toContain("src/f000.ts");
    const failedCard = s.fs.get(abs(`${INDEX_DIR}/modules/src/f000.ts.md`)) ?? "";
    expect(failedCard).toContain("Path: src/f000.ts");
    expect(failedCard).not.toContain("LLM summary");
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/f031.ts.md`))).toContain(
      "LLM summary for src/f031.ts",
    );
    expect(s.fs.get(abs(`${INDEX_DIR}/incomplete.md`))).not.toBeNull();
  });

  it("drops an out-of-batch card without rejecting the batch", async () => {
    const files = manyFiles(32);
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => {
        const ids = batchIdsFromPrompt(prompt);
        if (ids[0] === "src/f000.ts") {
          return {
            text: JSON.stringify({
              upsertCards: [
                { path: "modules/src/f031.ts.md", content: "out of batch" },
              ],
              removePaths: [],
            }),
            reason: "complete",
          };
        }
        return { text: batchEnvelope(prompt), reason: "complete" };
      },
    });
    const result = await runBatched(s, { enrichConcurrency: 1, enrichBatchFiles: 8 });

    // Previously a single out-of-batch path failed the whole batch. With
    // per-card tolerance only that card is dropped: the batch succeeds and
    // its files fall back to static cards.
    expect(result.failedBatches).toBe(0);
    expect(result.successfulBatches).toBe(4);
    expect(result.degraded).toBe(true);
    expect(result.degradationReason).toContain("丢弃");
    expect(result.staticRetainedFiles).toContain("src/f000.ts");
    const f000 = s.fs.get(abs(`${INDEX_DIR}/modules/src/f000.ts.md`)) ?? "";
    expect(f000).toContain("Path: src/f000.ts");
    expect(f000).not.toContain("out of batch");
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/f031.ts.md`))).toContain("LLM summary");
  });

  it("sends exactly one request when all files fit in a single batch", async () => {
    const s = scene({
      files: manyFiles(5),
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => ({ text: batchEnvelope(prompt), reason: "complete" }),
    });
    const result = await runBatched(s);
    expect(result.batches).toBe(1);
    expect(result.calls).toBe(1);
    expect(result.degraded).toBe(false);
  });

  it("sends no request and writes nothing on a zero-diff incremental run", async () => {
    const files = manyFiles(3);
    const first = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => ({ text: batchEnvelope(prompt), reason: "complete" }),
    });
    await runFull(first);

    const second = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => {
        throw new Error("no request expected on zero diff");
      },
    });
    for (const [key, content] of first.fs.files) second.fs.set(key, content);
    second.fs.list = Object.entries(files).map(([rel, text]) => ({
      path: abs(rel),
      rel,
      size: text.length,
      mtimeMs: 2,
    }));
    const result = await runIndexGeneration({
      workspaceRoot: root,
      mode: "incremental",
      options: { memoryFiles: second.memoryFiles },
      deps: second.deps,
    });

    expect(result.calls).toBe(0);
    expect(result.batches).toBe(0);
    expect(result.written).toEqual([]);
    expect(second.fs.writes).toEqual([]);
  });

  it("stops dispatching batches once the accumulated token budget is exhausted", async () => {
    const files = manyFiles(48);
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => ({ text: batchEnvelope(prompt), reason: "complete" }),
    });
    const result = await runBatched(s, {
      enrichConcurrency: 1,
      enrichBatchFiles: 8,
      enrichmentTokenBudget: 1,
    });

    expect(result.batches).toBe(6);
    expect(result.calls).toBe(1);
    expect(result.failedBatches).toBe(6);
    expect(result.degraded).toBe(true);
    expect(result.errors.join("\n")).toContain("预算耗尽");
    expect(result.staticRetainedFiles.length).toBe(48);
    for (const rel of Object.keys(files)) {
      expect(s.fs.get(abs(`${INDEX_DIR}/modules/${makeModuleId(rel)}.md`))).toContain("Path: ");
    }
  });

  it("partitions deterministically regardless of input order", () => {
    const docs = [
      { rel: "src/b.ts", text: "export const b = 2;\n".repeat(50) },
      { rel: "src/a.ts", text: "export const a = 1;\n" },
      { rel: "src/c.ts", text: `// ${"x".repeat(4_000)}\nexport function c() {}\n` },
    ];
    const first = partitionEnrichmentBatches(docs);
    expect(partitionEnrichmentBatches(docs)).toEqual(first);
    expect(partitionEnrichmentBatches([...docs].reverse())).toEqual(first);
    for (const batch of first) {
      expect(batch.files.length).toBeLessThanOrEqual(ENRICH_BATCH_MAX_FILES);
      expect(batch.excerpts.length).toBeLessThanOrEqual(ENRICH_BATCH_MAX_CHARS);
    }
  });

  it("slims outlines to the per-file cap and excludes binary / ignored files", async () => {
    const huge =
      Array.from({ length: 500 }, (_, i) => `const v${i} = "${"y".repeat(40)}"; // line ${i}`).join(
        "\n",
      ) + "\nDEEP_MARKER = 1;\n";
    const outline = buildEnrichmentOutline({ rel: "src/huge.ts", text: huge });
    expect(outline.length).toBeLessThanOrEqual(ENRICH_FILE_OUTLINE_CHARS);
    expect(outline).toContain("### src/huge.ts");
    expect(outline).not.toContain("DEEP_MARKER");

    const files: Record<string, string> = {
      "src/ok.ts": "export const ok = 1;\n",
      "assets/logo.png": "not-source",
      "node_modules/pkg/index.ts": "export const ignored = 2;\n",
      "debug.log": "log line\n",
    };
    const s = scene({ files, memory: { "AGENTS.md": "# 记忆\n" }, complete: null });
    const result = await runFull(s);
    expect(result.files).toContain(`${INDEX_DIR}/modules/src/ok.ts.md`);
    expect(result.files).not.toContain(`${INDEX_DIR}/modules/assets/logo.png.md`);
    expect(result.files).not.toContain(`${INDEX_DIR}/modules/node_modules/pkg/index.ts.md`);
    expect(result.files).not.toContain(`${INDEX_DIR}/modules/debug.log.md`);
        const manifest = parseManifest(s.fs.get(abs(INDEX_MANIFEST)));
        if (manifest.ok) expect(manifest.manifest.modules.map((m) => m.id)).toEqual(["src/ok.ts"]);
      });
    });
    
    // ---------------------------------------------------------------------------
    // Token-budget semantics for large repositories (task: 预算口径与批参数)
    // ---------------------------------------------------------------------------
    
    /** 500 modules spread across real-looking top-level directories with long
     * paths, so a flat root index would exceed the default 10K root budget. */
    function manyModulesInDirs(count: number): Record<string, string> {
      const dirs = ["src/core", "src/ui", "docs/guides", "tests/unit", "scripts/tools"];
      const files: Record<string, string> = {};
      for (let i = 0; i < count; i++) {
        const dir = dirs[i % dirs.length]!;
        const path = `${dir}/module_${String(i).padStart(3, "0")}_with_a_long_descriptive_name.ts`;
        files[path] = `export function f${i}(): number { return ${i}; }\n`;
      }
      return files;
    }
    
    /** Follow every backtick index reference from the root the way a model
     * navigates the v4 index: resolve relative to the containing file's
     * directory, expand group references, collect module cards, and require
     * every target to exist. */
    function walkRootReferences(
      rootText: string,
      read: (rel: string) => string,
      available: ReadonlySet<string>,
    ): Set<string> {
      const seen = new Set<string>();
      const cards = new Set<string>();
      const visit = (text: string, fromRelPath: string): void => {
        for (const raw of extractIndexReferences(text)) {
          const pointer = resolveIndexPointer(fromRelPath, raw);
          if (seen.has(pointer)) continue;
          seen.add(pointer);
          expect(available.has(pointer)).toBe(true);
          if (pointer.startsWith(`${INDEX_DIR}/groups/`)) visit(read(pointer), pointer);
          else if (pointer.startsWith(`${INDEX_DIR}/modules/`)) cards.add(pointer);
        }
      };
      visit(rootText, INDEX_ROOT_CARD);
      return cards;
    }
    
    describe("init-index service: token budgets for large repositories", () => {
      it("keeps 500 modules complete: grouped root within budget, bounded batches, all pointers reachable", async () => {
        const files = manyModulesInDirs(500);
        const s = scene({
          files,
          memory: { "AGENTS.md": "# 记忆\n" },
                complete: async (prompt) => ({ text: compactBatchEnvelope(prompt), reason: "complete" }),
              });
              // Explicitly use the DEFAULT root budget (runBatched otherwise overrides it).
        // No enrichmentTokenBudget override: with the retired fixed 12K cap a
        // 500-file run would stop early. The default is now unlimited.
        const result = await runBatched(s, {
          indexOutputBudget: INDEX_TOKEN_BUDGETS.rootIndex,
        });

            // No longer marked incomplete merely because the on-disk cards are huge.

            expect(result.degradationReason).toBeNull();

            expect(result.degraded).toBe(false);

        // Every batch ran; no budget skip was recorded with the default caps.
        expect(result.enrichmentStopReason).toBeNull();
        expect(result.failedBatches).toBe(0);
        expect(result.successfulBatches).toBe(result.batches);
        expect(result.budgetExceeded.filter((r) => r.kind === "enrichmentTotal")).toHaveLength(0);
        const manifest = parseManifest(s.fs.get(abs(INDEX_MANIFEST)) ?? "");
        expect(manifest.ok).toBe(true);
        if (manifest.ok) {
          expect(manifest.manifest.stats.completedBatches).toBe(result.batches);
          expect(manifest.manifest.stats.stopReason).toBeNull();
        }
        
        expect(result.budgetExceeded.filter((r) => r.kind === "rootIndex")).toHaveLength(0);
        expect(result.cardTokensTotal).toBeGreaterThan(result.rootTokens);
    
        const rootText = s.fs.get(abs(INDEX_ROOT_CARD)) ?? "";
        expect(estimateIndexTokens(rootText)).toBeLessThanOrEqual(INDEX_TOKEN_BUDGETS.rootIndex);
        expect(result.rootTokens).toBe(result.tokens);
        expect(result.budget.kind).toBe("rootIndex");
        expect(result.budget.withinBudget).toBe(true);
    
        // 500 files with 8-file cap → at most 63 batches.
        expect(result.batches).toBe(Math.ceil(500 / ENRICH_BATCH_MAX_FILES));
        expect(result.batches).toBeLessThan(80);
        expect(result.batchOutputTokens).toBeGreaterThan(0);
    
        // Every reference from the root reaches an existing card.
        const cards = walkRootReferences(rootText, (rel) => s.fs.get(abs(rel)) ?? "", new Set(result.files));
        for (const rel of Object.keys(files)) {
          cards.has(`${INDEX_DIR}/modules/${makeModuleId(rel)}.md`) ||
            expect.unreachable(`unreachable card for ${rel}`);
        }
        expect(cards.size).toBe(500);
    
        // Partition is deterministic (same input → same batches, byte-identical).
        const docs = Object.entries(files).map(([rel, text]) => ({ rel, text }));
        expect(partitionEnrichmentBatches(docs)).toEqual(partitionEnrichmentBatches([...docs].reverse()));
        for (const batch of partitionEnrichmentBatches(docs)) {
          expect(batch.files.length).toBeLessThanOrEqual(ENRICH_BATCH_MAX_FILES);
          expect(batch.chars).toBeLessThanOrEqual(ENRICH_BATCH_MAX_CHARS);
          expect(batch.estimatedOutputTokens).toBeLessThanOrEqual(ENRICH_BATCH_MAX_OUTPUT_TOKENS);
        }
      });
    
      it("single over-budget card falls back only that file to static and marks it incomplete", async () => {
        const s = scene({
          files: SOURCE_FILES,
          memory: { "AGENTS.md": "# 记忆\n" },
          complete: async () => {
            const body = JSON.parse(fullEnvelope(FILE_IDS)) as {
              upsertCards: Array<{ path: string; content: string }>;
            };
            const target = body.upsertCards.find((card) => card.path === "modules/src/a.ts.md");
            // 20K 'x' ≈ 5000 heuristic tokens — still over the raised 3K cap.
            if (target) target.content = `# Module src/a.ts\n\n${"x".repeat(20_000)}\n`;
            return { text: JSON.stringify(body), reason: "complete" };
          },
        });
        const result = await runFull(s);
    
        expect(result.degraded).toBe(true);
        expect(result.degradationReason).toContain("卡");
        const cardReasons = result.budgetExceeded.filter((r) => r.kind === "cardOutput");
        expect(cardReasons).toHaveLength(1);
        expect(cardReasons[0]?.path).toBe("src/a.ts");
        expect(result.staticRetainedFiles).toContain("src/a.ts");
    
        const staticCard = s.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`)) ?? "";
        expect(staticCard).toContain("## Key Exports");
        expect(staticCard).not.toContain("xxxxx");
        // Other cards keep their LLM content — the failure did not spread.
        expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/b.ts.md`))).toContain("LLM summary for src/b.ts");
        expect(s.fs.get(abs(`${INDEX_DIR}/incomplete.md`))).not.toBeNull();
      });
    
      it("card above the old 1K cap but within the raised cap keeps its LLM summary", async () => {
        const s = scene({
          files: SOURCE_FILES,
          memory: { "AGENTS.md": "# 记忆\n" },
          complete: async () => {
            const body = JSON.parse(fullEnvelope(FILE_IDS)) as {
              upsertCards: Array<{ path: string; content: string }>;
            };
            const target = body.upsertCards.find((card) => card.path === "modules/src/a.ts.md");
            // 4.8K 'x' ≈ 1200 heuristic tokens: over the old 1000 cap, under the new 3000 cap.
            if (target) target.content = frasCard("src/a.ts", "x".repeat(4_800));
            return { text: JSON.stringify(body), reason: "complete" };
          },
        });
        const result = await runFull(s);
    
        expect(result.degraded).toBe(false);
        expect(result.budgetExceeded.filter((r) => r.kind === "cardOutput")).toHaveLength(0);
        expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`))).toContain("xxxxx");
      });
    
      it("root over budget degrades to reachable groups with byte-stable output", async () => {
        const files = manyModulesInDirs(120);
        const render = async (): Promise<{
          result: Awaited<ReturnType<typeof runFull>>;
          root: string;
          groups: Map<string, string>;
          fs: FakeIndexFs;
        }> => {
          const s = scene({
            files,
            memory: { "AGENTS.md": "# 记忆\n" },
            complete: async (prompt) => ({ text: batchEnvelope(prompt), reason: "complete" }),
          });
          const result = await runBatched(s, { indexOutputBudget: 10 });
          const root = s.fs.get(abs(INDEX_ROOT_CARD)) ?? "";
          const groups = new Map<string, string>();
          for (const rel of result.files) {
            if (rel.startsWith(`${INDEX_DIR}/groups/`)) groups.set(rel, s.fs.get(abs(rel)) ?? "");
          }
          return { result, root, groups, fs: s.fs };
        };
    
        const first = await render();
        expect(first.result.budget.withinBudget).toBe(false);
        expect(first.result.budgetExceeded.some((r) => r.kind === "rootIndex")).toBe(true);
        expect(first.groups.size).toBeGreaterThan(0);
    
        const cards = walkRootReferences(
          first.root,
          (rel) => first.fs.get(abs(rel)) ?? "",
          new Set(first.result.files),
        );
        for (const rel of Object.keys(files)) {
          cards.has(`${INDEX_DIR}/modules/${makeModuleId(rel)}.md`) ||
            expect.unreachable(`grouped root lost pointer to ${rel}`);
        }
        expect(cards.size).toBe(120);
    
        const second = await render();
        expect(second.root).toBe(first.root);
        expect([...second.groups.entries()].sort()).toEqual([...first.groups.entries()].sort());
      });
    
      it("records cumulative-budget reasons and keeps batchOutputTokens bounded", async () => {
        const files = manyFiles(48);
        const s = scene({
          files,
          memory: { "AGENTS.md": "# 记忆\n" },
          complete: async (prompt) => ({ text: batchEnvelope(prompt), reason: "complete" }),
        });
            const result = await runBatched(s, { enrichConcurrency: 1, enrichBatchFiles: 8, enrichmentTokenBudget: 1 });
        
            expect(result.failedBatches).toBe(6);
            expect(result.budgetExceeded.some((r) => r.kind === "enrichmentTotal")).toBe(true);        expect(result.batchOutputTokens).toBe(0);
        expect(result.enrichmentStopReason).toBe("enrichmentTokenBudgetExceeded");
      });
    });

// ---------------------------------------------------------------------------
// Regression: self-reference (two real smoke defects)
// ---------------------------------------------------------------------------

describe("init-index service: self-reference guard", () => {
  it("never indexes a memory file written between runs: empty workspace → full → zero-diff incremental", async () => {
    const files: Record<string, string> = {
      "src/a.ts": "export function run(): void {}\n",
    };
    let calls = 0;
    const s = scene({
      files,
      memory: {}, // no AGENTS.md yet — exactly the smoke scenario
      complete: async () => {
        calls += 1;
        return { text: fullEnvelope(["src/a.ts"]), reason: "complete" };
      },
    });

    const first = await runIndexGeneration({
      workspaceRoot: root,
      mode: "full",
      options: {},
      deps: s.deps,
    });
    // The host must not fabricate a memory file at all.
    expect(first.injectedMemoryFiles).toEqual([]);
    expect(s.fs.get(abs("AGENTS.md"))).toBeNull();
    expect(calls).toBe(1);
    const manifestAfterFirst = s.fs.get(abs(INDEX_MANIFEST));
    const writesAfterFirst = s.fs.writes.length;

    // A child session writes the real AGENTS.md between runs and it is listed
    // as a workspace source. The buggy build treated it as a BRAND-NEW file
    // (extra call, card churn, manifest drift), breaking zero-diff
    // incrementality. Already carrying our block, so no re-injection write.
    const childMemory = `# 项目记忆\n\n- keep me\n\n${INDEX_MANAGED_START}\n## Project Index\n@${INDEX_POINTER}\n${INDEX_MANAGED_END}\n`;
    s.fs.set(abs("AGENTS.md"), childMemory);
    s.fs.list.push({
      path: abs("AGENTS.md"),
      rel: "AGENTS.md",
      size: childMemory.length,
      mtimeMs: 2,
    });
    const second = await runIndexGeneration({
      workspaceRoot: root,
      mode: "incremental",
      options: {},
      deps: s.deps,
    });

    expect(second.calls).toBe(0);
    expect(calls).toBe(1);
    expect(second.written).toEqual([]);
    expect(s.fs.writes.length).toBe(writesAfterFirst);
    expect(s.fs.get(abs(INDEX_MANIFEST))).toBe(manifestAfterFirst);
    const manifest = parseManifest(s.fs.get(abs(INDEX_MANIFEST)));
    if (manifest.ok) {
      expect(manifest.manifest.modules.map((m) => m.path)).toEqual(["src/a.ts"]);
    }
  });

  it("excludes all discovered project memory files and the whole .iflow/ tree", async () => {
    const files: Record<string, string> = {
      "src/a.ts": "export function run(): void {}\n",
      "docs/IFLOW.md": "# 文档记忆\n",
      ".iflow/index/root.md": "# stale index bytes\n",
    };
    const s = scene({
      files,
      memory: {},
      complete: async () => ({ text: fullEnvelope(["src/a.ts"]), reason: "complete" }),
    });
    const deps: IndexGenerationDeps = {
      ...s.deps,
      discoverMemoryFiles: async () => [abs("docs/IFLOW.md"), abs("AGENTS.md")],
    };
    const result = await runIndexGeneration({
      workspaceRoot: root,
      mode: "full",
      options: {},
      deps,
    });

    expect(result.degraded).toBe(false);
    const manifest = parseManifest(s.fs.get(abs(INDEX_MANIFEST)));
    if (manifest.ok) {
      expect(manifest.manifest.modules.map((m) => m.path)).toEqual(["src/a.ts"]);
    }
    for (const rel of ["docs/IFLOW.md", "AGENTS.md", ".iflow/index/root.md"]) {
      expect(result.files.some((file) => file.startsWith(`${INDEX_DIR}/modules/`) && file.includes(rel))).toBe(false);
    }
  });
});

// ---------------------------------------------------------------------------
// Regression: bounded adaptive binary split-retry (slow gateway)
// ---------------------------------------------------------------------------

describe("init-index service: bounded split-retry", () => {
  it("splits a timed-out batch into deterministic halves, retries both and keeps every model card", async () => {
    const files = manyFiles(4); // all four fit in one batch
    let attempt = 0;
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => {
        attempt += 1;
        if (attempt === 1) return { text: "", reason: "timeout" };
        return { text: batchEnvelope(prompt), reason: "complete" };
      },
    });
    const result = await runBatched(s, { enrichConcurrency: 1 });

    expect(result.batches).toBe(1);
    expect(result.calls).toBe(3); // 1 initial timeout + 2 retried halves
    expect(result.batchRetries).toBe(1);
    expect(result.splitBatches).toBe(2);
    expect(result.successfulBatches).toBe(1);
    expect(result.failedBatches).toBe(0);
    expect(result.staticRetainedFiles).toEqual([]);
    expect(result.degraded).toBe(false);
    for (const rel of Object.keys(files)) {
      const id = makeModuleId(rel);
      expect(s.fs.get(abs(`${INDEX_DIR}/modules/${id}.md`))).toContain(`LLM summary for ${id}`);
    }
  });

  it("keeps every file static when the batch and both halves time out (depth capped)", async () => {
    const files = manyFiles(4);
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => ({ text: "", reason: "timeout" }),
    });
    const result = await runBatched(s, { enrichConcurrency: 1 });

    expect(result.degraded).toBe(true);
    expect(result.failedBatches).toBe(1);
    // 1 initial + 2 halves + 4 quarters (depth 2 stops any further split).
    expect(result.calls).toBe(7);
    expect(result.batchRetries).toBe(3); // parent + two half batches entered split
    expect(result.splitBatches).toBe(6); // 2 halves + 4 quarters
    expect(result.staticRetainedFiles).toEqual(Object.keys(files).sort());
    expect(s.fs.get(abs(`${INDEX_DIR}/incomplete.md`))).not.toBeNull();
    for (const rel of Object.keys(files)) {
      const card = s.fs.get(abs(`${INDEX_DIR}/modules/${makeModuleId(rel)}.md`)) ?? "";
      expect(card).toContain("Path: ");
      expect(card).not.toContain("LLM summary");
    }
  });

  it("retries stalled/failed transport reasons but never a user cancellation", async () => {
    for (const reason of ["stalled", "failed"] as const) {
      const files = manyFiles(4);
      let attempt = 0;
      const s = scene({
        files,
        memory: { "AGENTS.md": "# 记忆\n" },
        complete: async (prompt) => {
          attempt += 1;
          if (attempt === 1) return { text: "", reason };
          return { text: batchEnvelope(prompt), reason: "complete" };
        },
      });
      const result = await runBatched(s, { enrichConcurrency: 1 });
      expect(result.batchRetries).toBe(1);
      expect(result.calls).toBe(3);
    }

    const cancelled = scene({
      files: manyFiles(4),
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => ({ text: "", reason: "cancelled" }),
    });
    const result = await runBatched(cancelled, { enrichConcurrency: 1 });
    expect(result.calls).toBe(1);
    expect(result.batchRetries).toBe(0);
    expect(result.splitBatches).toBe(0);
  });

  it("degrades a whole-batch JSON failure per-card and keeps every card that parses", async () => {
    const files = manyFiles(4); // all four fit in one batch
    let attempt = 0;
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => {
        attempt += 1;
        // Whole batch returns broken JSON; each 1-file retry returns a valid card.
        if (attempt === 1) return { text: "not-json", reason: "complete" };
        return { text: batchEnvelope(prompt), reason: "complete" };
      },
    });
    const result = await runBatched(s, { enrichConcurrency: 1 });

    expect(result.batches).toBe(1);
    expect(result.calls).toBe(5); // 1 whole batch + 4 per-card retries
    expect(result.batchRetries).toBe(0); // per-card degradation is NOT split-retry
    expect(result.splitBatches).toBe(0);
    expect(result.successfulBatches).toBe(1);
    expect(result.failedBatches).toBe(0);
    expect(result.degraded).toBe(false);
    expect(result.staticRetainedFiles).toEqual([]);
    for (const rel of Object.keys(files)) {
      const id = makeModuleId(rel);
      expect(s.fs.get(abs(`${INDEX_DIR}/modules/${id}.md`))).toContain(`LLM summary for ${id}`);
    }
  });

  it("keeps every file static when even per-card JSON retries fail", async () => {
    const s = scene({
      files: manyFiles(4),
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => ({ text: "not-json", reason: "complete" }),
    });
    const result = await runBatched(s, { enrichConcurrency: 1 });

    expect(result.calls).toBe(5); // 1 whole batch + 4 failed per-card retries
    expect(result.batchRetries).toBe(0);
    expect(result.splitBatches).toBe(0);
    expect(result.failedBatches).toBe(1);
    expect(result.degraded).toBe(true);
    expect(result.errors.join("\n")).toContain("不符合索引契约");
    expect(result.staticRetainedFiles.length).toBe(4);
  });

  it("salvages a fenced, mid-stream truncated envelope instead of losing the batch", async () => {
    const files = manyFiles(4);
    const ids = Object.keys(files).map(makeModuleId).sort();
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => {
        // A fence + prose preamble + a reply cut off mid-string: this used to
        // be a single `invalid-json` that voided all four cards.
        const full = JSON.stringify({
          upsertCards: ids.map((id) => ({ path: `modules/${id}.md`, content: frasCard(id) })),
          removePaths: [],
        });
        const cut = full.slice(0, Math.floor(full.length * 0.55));
        return { text: "```json\nHere you go:\n" + cut, reason: "complete" };
      },
    });
    const result = await runBatched(s, { enrichConcurrency: 1 });

    expect(result.batches).toBe(1);
    expect(result.failedBatches).toBe(0); // no whole-batch invalid-json loss
    // The last partially-streamed card falls back to static (degraded), but
    // the batch succeeds and every surviving card is kept — never discarded.
    expect(result.jsonRepairedBatches).toBeGreaterThan(0);
    const first = s.fs.get(abs(`${INDEX_DIR}/modules/${ids[0]}.md`)) ?? "";
    expect(first).toContain("LLM summary");
    expect(result.staticRetainedFiles).not.toContain(ids[0]!);
  });

  it("never retries an empty-content batch: static cards, incomplete, plain-language reason", async () => {
    const files = manyFiles(4);
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => ({ text: "", reason: "empty-content" }),
    });
    const progress: EnrichmentBatchProgress[] = [];
    const result = await runBatched(s, { enrichConcurrency: 1 }, (p) => progress.push(p));

    // Splitting a thinking-only response cannot produce a body: one call only.
    expect(result.batches).toBe(1);
    expect(result.calls).toBe(1);
    expect(result.batchRetries).toBe(0);
    expect(result.splitBatches).toBe(0);
    expect(result.failedBatches).toBe(1);
    expect(result.degraded).toBe(true);
    expect(result.staticRetainedFiles).toEqual(Object.keys(files).sort());

    const reasonText = "模型只返回了思考内容，未返回索引正文；请更换模型或关闭思考模式";
    expect(result.errors.join("\n")).toContain(reasonText);
    expect(result.degradationReason).toContain(reasonText);
    expect(s.fs.get(abs(`${INDEX_DIR}/incomplete.md`)) ?? "").toContain(reasonText);
    expect(progress[0]?.message).toContain(reasonText);
    const manifest = parseManifest(s.fs.get(abs(INDEX_MANIFEST)) ?? "");
    if (manifest.ok) expect(manifest.manifest.stats.incomplete).toBe(true);
    for (const rel of Object.keys(files)) {
      const card = s.fs.get(abs(`${INDEX_DIR}/modules/${makeModuleId(rel)}.md`)) ?? "";
      expect(card).toContain("Path: ");
      expect(card).not.toContain("LLM summary");
    }
  });

  it("does NOT split-retry a stalled/timeout batch whose output was consumed by thinking", async () => {
    const reasonText = "模型思考占满输出导致停滞，未返回索引正文；拆分重试无法解决，请更换模型或关闭思考模式";
    for (const reason of ["stalled", "timeout"] as const) {
      const files = manyFiles(4);
      const s = scene({
        files,
        memory: { "AGENTS.md": "# 记忆\n" },
        complete: async () => ({ text: "", reason, reasoningChars: 2_000 }),
      });
      const progress: EnrichmentBatchProgress[] = [];
      const result = await runBatched(s, { enrichConcurrency: 1 }, (p) => progress.push(p));

      // One real HTTP call only: splitting cannot produce a body when the
      // thinking channel swallowed the whole output window.
      expect(result.batches).toBe(1);
      expect(result.calls).toBe(1);
      expect(result.batchRetries).toBe(0);
      expect(result.splitBatches).toBe(0);
      expect(result.failedBatches).toBe(1);
      expect(result.degraded).toBe(true);
      expect(result.staticRetainedFiles).toEqual(Object.keys(files).sort());
      expect(result.errors.join("\n")).toContain(reasonText);
      expect(result.degradationReason).toContain(reasonText);
      expect(s.fs.get(abs(`${INDEX_DIR}/incomplete.md`)) ?? "").toContain(reasonText);
      expect(progress[0]?.message).toContain(reasonText);
      const manifest = parseManifest(s.fs.get(abs(INDEX_MANIFEST)) ?? "");
      if (manifest.ok) expect(manifest.manifest.stats.incomplete).toBe(true);
      for (const rel of Object.keys(files)) {
        const card = s.fs.get(abs(`${INDEX_DIR}/modules/${makeModuleId(rel)}.md`)) ?? "";
        expect(card).toContain("Path: ");
        expect(card).not.toContain("LLM summary");
      }
    }
  });

  it("still split-retries a stalled batch when no reasoning was produced", async () => {
    const files = manyFiles(4);
    let attempt = 0;
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => {
        attempt += 1;
        if (attempt === 1) return { text: "", reason: "stalled", reasoningChars: 0 };
        return { text: batchEnvelope(prompt), reason: "complete" };
      },
    });
    const result = await runBatched(s, { enrichConcurrency: 1 });

    expect(result.calls).toBe(3); // 1 stalled + 2 retried halves
    expect(result.batchRetries).toBe(1);
    expect(result.splitBatches).toBe(2);
    expect(result.failedBatches).toBe(0);
    expect(result.successfulBatches).toBe(1);
    expect(result.staticRetainedFiles).toEqual([]);
  });

  it("caps split depth at INDEX_RETRY_MAX_DEPTH", () => {
    expect(INDEX_RETRY_MAX_DEPTH).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// Contract: retries / per-card degradation / budget backfill never emit extra
// onBatch progress. One ORIGINAL batch == exactly one callback, total fixed.
// ---------------------------------------------------------------------------

describe("init-index service: onBatch 每批恰好一次（重试/降级/补报不额外回调）", () => {
  it("拆半重试不额外回调：进度数等于原始批次数，total 固定为 1", async () => {
    const files = manyFiles(4);
    const progress: EnrichmentBatchProgress[] = [];
    let attempt = 0;
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => {
        attempt += 1;
        if (attempt === 1) return { text: "", reason: "timeout" };
        return { text: batchEnvelope(prompt), reason: "complete" };
      },
    });
    const result = await runBatched(s, { enrichConcurrency: 1 }, (p) => progress.push(p));

    expect(result.batches).toBe(1);
    expect(result.calls).toBe(3); // 1 次超时 + 2 个半批重试
    expect(progress).toHaveLength(1);
    expect(progress.length).toBe(result.batches);
    expect(progress[0]!.index).toBe(1);
    expect(progress[0]!.total).toBe(1);
    expect(new Set(progress.map((p) => p.index)).size).toBe(1);
  });

  it("深度全超时拆分：回调数等于 result.batches（1），不是 calls 或拆分数", async () => {
    const files = manyFiles(4);
    const progress: EnrichmentBatchProgress[] = [];
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => ({ text: "", reason: "timeout" }),
    });
    const result = await runBatched(s, { enrichConcurrency: 1 }, (p) => progress.push(p));

    expect(result.degraded).toBe(true);
    expect(result.batches).toBe(1);
    expect(result.calls).toBe(7); // 1 次整批 + 2 半批 + 4 四分之一批
    expect(result.splitBatches).toBe(6);
    expect(progress).toHaveLength(1);
    expect(progress.length).toBe(result.batches);
    expect(progress.length).not.toBe(result.calls);
    expect(progress.length).not.toBe(result.splitBatches);
    expect(progress[0]!.total).toBe(1);
    expect(new Set(progress.map((p) => p.index)).size).toBe(1);
  });

  it("逐卡降级不额外回调：整批契约失败后逐卡重试，回调仍为 1", async () => {
    const files = manyFiles(4);
    const progress: EnrichmentBatchProgress[] = [];
    let attempt = 0;
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => {
        attempt += 1;
        // 整批返回坏 JSON，随后每个 1 文件重试返回合法卡片。
        if (attempt === 1) return { text: "not-json", reason: "complete" };
        return { text: batchEnvelope(prompt), reason: "complete" };
      },
    });
    const result = await runBatched(s, { enrichConcurrency: 1 }, (p) => progress.push(p));

    expect(result.batches).toBe(1);
    expect(result.calls).toBe(5); // 1 整批 + 4 逐卡重试
    expect(result.batchRetries).toBe(0);
    expect(result.splitBatches).toBe(0);
    expect(progress).toHaveLength(1);
    expect(progress.length).toBe(result.batches);
    expect(progress[0]!.total).toBe(1);
    expect(new Set(progress.map((p) => p.index)).size).toBe(1);
  });

  it("混合场景：多批并发 + 部分拆半 + 部分逐卡降级，仍每批恰好回调一次", async () => {
    const files = manyFiles(32); // 4 批 × 8 文件
    const progress: EnrichmentBatchProgress[] = [];
    const timedOut = new Set<string>();
    const contractFailed = new Set<string>();
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => {
        const first = batchIdsFromPrompt(prompt)[0] ?? "";
        if (first === makeModuleId("src/f000.ts") && !timedOut.has(first)) {
          timedOut.add(first);
          return { text: "", reason: "timeout" };
        }
        if (first === makeModuleId("src/f008.ts") && !contractFailed.has(first)) {
          contractFailed.add(first);
          return { text: "not-json", reason: "complete" };
        }
        return { text: batchEnvelope(prompt), reason: "complete" };
      },
    });
    const result = await runBatched(
      s,
      { enrichConcurrency: 2, enrichBatchFiles: 8 },
      (p) => progress.push(p),
    );

    expect(result.batches).toBe(4);
    expect(result.calls).toBeGreaterThan(result.batches); // 确有拆半 + 逐卡重试
    expect(progress).toHaveLength(result.batches);
    expect(new Set(progress.map((p) => p.index)).size).toBe(result.batches);
    expect(progress.every((p) => p.total === result.batches)).toBe(true);
  });

  it("预算耗尽补报不重复：worker 已报批次与收尾补报共享 reported Set", async () => {
    const files = manyFiles(48); // 6 批 × 8 文件，预算只允许发出 1 批
    const progress: EnrichmentBatchProgress[] = [];
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => ({ text: batchEnvelope(prompt), reason: "complete" }),
    });
    const result = await runBatched(
      s,
      { enrichConcurrency: 1, enrichBatchFiles: 8, enrichmentTokenBudget: 1 },
      (p) => progress.push(p),
    );

    expect(result.batches).toBe(6);
    expect(result.calls).toBe(1);
    expect(progress).toHaveLength(result.batches);
    expect(new Set(progress.map((p) => p.index)).size).toBe(result.batches);
    expect(progress.every((p) => p.total === result.batches)).toBe(true);
    // 6 个批次各报一次：1 个由 worker 上报，5 个由收尾补报，无重复。
    expect(progress.map((p) => p.index).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

// ---------------------------------------------------------------------------
// Regression: slow-gateway batch sizing and global enrichment time budget
// ---------------------------------------------------------------------------

describe("init-index service: enrichment defaults and time budget", () => {
  it("uses 8-file batches, 6 in-flight requests and a 3-level retry depth by default", async () => {
    expect(ENRICH_BATCH_MAX_FILES).toBe(8);
    expect(ENRICH_BATCH_MAX_CHARS).toBe(48_000);
    expect(ENRICH_DEFAULT_CONCURRENCY).toBe(6);
    expect(ENRICH_MAX_CONCURRENCY).toBe(8);
    expect(INDEX_RETRY_MAX_DEPTH).toBe(3);
    expect(ENRICHMENT_TIME_BUDGET_MS).toBe(Infinity);

    const files = manyFiles(20);
    const docs = Object.entries(files).map(([rel, text]) => ({ rel, text }));
    // 20 files partition into 8 + 8 + 4 (16-file batches raised timeout risk).
    expect(partitionEnrichmentBatches(docs).map((batch) => batch.files.length)).toEqual([8, 8, 4]);

    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => ({ text: batchEnvelope(prompt), reason: "complete" }),
    });
    const result = await runBatched(s, { enrichConcurrency: 1 });

    expect(result.batches).toBe(3);
    expect(result.calls).toBe(3);
    // Total card count is unchanged despite the larger batch size.
    for (const rel of Object.keys(files)) {
      expect(s.fs.get(abs(`${INDEX_DIR}/modules/${makeModuleId(rel)}.md`))).toContain("LLM summary");
    }
    expect(result.batchRetries).toBe(0);
    expect(result.splitBatches).toBe(0);
    expect(result.enrichBatchFiles).toBe(8);
    expect(result.enrichRetryMaxDepth).toBe(3);
    expect(result.enrichmentTimeBudgetMs).toBe(Infinity);
    expect(result.enrichmentStopReason).toBeNull();
    expect(result.degraded).toBe(false);
  });

  it("does not stop on elapsed wall-clock time by default", async () => {
    const files = manyFiles(24); // 3 batches of 8
    let fakeMs = 0;
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      now: () => new Date(fakeMs),
      complete: async (prompt) => {
        fakeMs += 120_000; // each slow call burns two fake minutes
        return { text: batchEnvelope(prompt), reason: "complete" };
      },
    });
    const result = await runBatched(s, { enrichConcurrency: 1, enrichBatchFiles: 8 });

    expect(result.batches).toBe(3);
    expect(result.calls).toBe(3); // no time-based early stop
    expect(result.successfulBatches).toBe(3);
    expect(result.failedBatches).toBe(0);
    expect(result.enrichmentStopReason).toBeNull();
    expect(result.enrichmentTimeBudgetMs).toBe(Infinity);
    expect(result.budgetExceeded.some((r) => r.kind === "enrichmentTotal")).toBe(false);
    expect(result.degraded).toBe(false);
    // With no whole-phase ceiling, every request keeps the full 180s window.
    expect(s.completionOpts.map((o) => o.timeoutMs)).toEqual([
      INTERNAL_PROMPT_TIMEOUT_MS,
      INTERNAL_PROMPT_TIMEOUT_MS,
      INTERNAL_PROMPT_TIMEOUT_MS,
    ]);
  });

  it("splits a timed-out 8-file batch into 4+4 and keeps every model card", async () => {
    const files = manyFiles(8);
    let attempt = 0;
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => {
        attempt += 1;
        if (attempt === 1) return { text: "", reason: "timeout" };
        return { text: batchEnvelope(prompt), reason: "complete" };
      },
    });
    const result = await runBatched(s, { enrichConcurrency: 1 });

    expect(result.batches).toBe(1);
    expect(result.calls).toBe(3); // 1 timeout + 2 retried halves
    expect(result.batchRetries).toBe(1);
    expect(result.splitBatches).toBe(2);
    expect(result.successfulBatches).toBe(1);
    expect(result.failedBatches).toBe(0);
    expect(result.staticRetainedFiles).toEqual([]);
    for (const rel of Object.keys(files)) {
      const id = makeModuleId(rel);
      expect(s.fs.get(abs(`${INDEX_DIR}/modules/${id}.md`))).toContain(`LLM summary for ${id}`);
    }
  });

  it("stops dispatching later batches once the global time budget is exhausted", async () => {
    const files = manyFiles(24); // 3 batches of 8
    let fakeMs = 0;
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      now: () => new Date(fakeMs),
      complete: async (prompt) => {
        fakeMs += 60_000; // each slow gateway call burns one minute
        return { text: batchEnvelope(prompt), reason: "complete" };
      },
    });
    const result = await runBatched(s, {
      enrichConcurrency: 1,
      enrichBatchFiles: 8,
      enrichmentTimeBudgetMs: 100_000,
    });

    expect(result.batches).toBe(3);
    expect(result.calls).toBe(2); // third batch never dispatched
    expect(result.enrichmentStopReason).toBe("enrichmentTimeBudgetExceeded");
    expect(result.degraded).toBe(true);
    expect(result.errors.join("\n")).toContain("时间预算耗尽");
    expect(result.failedBatches).toBe(1);
    expect(result.staticRetainedFiles).toEqual(
      Array.from({ length: 8 }, (_, i) => `src/f${String(16 + i).padStart(3, "0")}.ts`),
    );
    const f016 = s.fs.get(abs(`${INDEX_DIR}/modules/src/f016.ts.md`)) ?? "";
    expect(f016).toContain("Path: src/f016.ts");
    expect(f016).not.toContain("LLM summary");
    expect(s.fs.get(abs(`${INDEX_DIR}/incomplete.md`))).not.toBeNull();
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/f000.ts.md`))).toContain("LLM summary");
    // A wall-clock stop is not misreported as one of the four token budgets.
    expect(result.budgetExceeded.some((r) => r.kind === "enrichmentTotal")).toBe(false);
  });

  it("stops split retries once the global time budget is exhausted", async () => {
    const files = manyFiles(8);
    let fakeMs = 0;
    let attempt = 0;
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      now: () => new Date(fakeMs),
      complete: async (prompt) => {
        fakeMs += 60_000;
        attempt += 1;
        if (attempt === 1) return { text: "", reason: "timeout" };
        return { text: batchEnvelope(prompt), reason: "complete" };
      },
    });
    const result = await runBatched(s, {
      enrichConcurrency: 1,
      enrichmentTimeBudgetMs: 100_000,
    });

    // 1 timeout (t=60s) → split; first half succeeds (t=120s) → the second
    // half is never dispatched because the 100s budget is already gone.
    expect(result.calls).toBe(2);
    expect(result.batchRetries).toBe(1);
    expect(result.splitBatches).toBe(1);
    expect(result.enrichmentStopReason).toBe("enrichmentTimeBudgetExceeded");
    expect(result.staticRetainedFiles).toEqual(
      Array.from({ length: 4 }, (_, i) => `src/f${String(4 + i).padStart(3, "0")}.ts`),
    );
    expect(result.degraded).toBe(true);
    expect(s.fs.get(abs(`${INDEX_DIR}/incomplete.md`))).not.toBeNull();
  });
});

describe("init-index service: centrality hub selection", () => {
  const hubFiles: Record<string, string> = {
    "src/hub.ts": "export function hub(): void {}\n",
    "src/a.ts": "import { hub } from './hub.js';\nexport function a(): void { hub(); }\n",
    "src/b.ts": "import { hub } from './hub.js';\nexport function b(): void { hub(); }\n",
    "src/c.ts": "import { hub } from './hub.js';\nexport function c(): void { hub(); }\n",
    "src/d.ts": "import { hub } from './hub.js';\nexport function d(): void { hub(); }\n",
    "src/e.ts": "import { hub } from './hub.js';\nexport function e(): void { hub(); }\n",
    "src/f.ts": "import { hub } from './hub.js';\nexport function f(): void { hub(); }\n",
    "src/g.ts": "import { hub } from './hub.js';\nexport function g(): void { hub(); }\n",
    "src/h.ts": "import { hub } from './hub.js';\nexport function h(): void { hub(); }\n",
    "src/z.ts": "export function z(): void {}\n",
  };

  function hubScene(tokenizer?: Tokenizer) {
    return scene({
      files: hubFiles,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: null,
      tokenizer,
    });
  }

  it("keeps the high-centrality hub in the root and makes every reference reachable", async () => {
    // Line-count tokenizer makes the threshold independent of reference text
    // length: the flat root needs one label + reference line per module (~36),
    // while the grouped root with a single hub reference needs ~17.
    const lineTokenizer: Tokenizer = (text) => text.split(/\r?\n/).length;
    const s = hubScene(lineTokenizer);
    const result = await runIndexGeneration({
      workspaceRoot: root,
      mode: "full",
      options: { memoryFiles: s.memoryFiles, indexOutputBudget: 25 },
      deps: s.deps,
    });

    const rootText = s.fs.get(abs(INDEX_ROOT_CARD)) ?? "";
    expect(rootText).toContain("`modules/src/hub.ts.md`");
    expect(rootText).toContain("`groups/src.md`");
    expect(rootText).toContain("Hubs");
    // The v4 root carries no `@` imports at all.
    expect(extractPointers(rootText)).toEqual([]);

    const references = extractIndexReferences(rootText);
    // Expand group references to the card references they carry, resolving
    // each relative to the file that contains it.
    const files = new Set(result.files);
    const reachable = new Set<string>();
    for (const reference of references) {
      const resolved = resolveIndexPointer(INDEX_ROOT_CARD, reference);
      reachable.add(resolved);
      if (!resolved.startsWith(`${INDEX_DIR}/groups/`)) continue;
      for (const inner of extractIndexReferences(s.fs.get(abs(resolved)) ?? "")) {
        reachable.add(resolveIndexPointer(resolved, inner));
      }
    }
    const check = checkIndexReferences(
      rootText,
      [...files],
      INDEX_ROOT_CARD,
    );
    expect(check.ok).toBe(true);
    expect(check.missing).toEqual([]);
    // Every card reached through root → group is a real file this run wrote.
    for (const resolved of reachable) expect(files.has(resolved)).toBe(true);
    for (const rel of Object.keys(hubFiles)) {
      expect(reachable.has(`${INDEX_DIR}/modules/${makeModuleId(rel)}.md`)).toBe(true);
    }
  });

  it("is deterministic: identical inputs yield byte-identical grouped root and group files", async () => {
    const first = hubScene();
    await runIndexGeneration({
      workspaceRoot: root,
      mode: "full",
      options: { memoryFiles: first.memoryFiles, indexOutputBudget: 150 },
      deps: first.deps,
    });
    const rootText = first.fs.get(abs(INDEX_ROOT_CARD));
    const groupText = first.fs.get(abs(".iflow/index/groups/src.md"));

    const second = hubScene();
    await runIndexGeneration({
      workspaceRoot: root,
      mode: "full",
      options: { memoryFiles: second.memoryFiles, indexOutputBudget: 150 },
      deps: second.deps,
    });
    expect(second.fs.get(abs(INDEX_ROOT_CARD))).toBe(rootText);
    expect(second.fs.get(abs(".iflow/index/groups/src.md"))).toBe(groupText);
  });

  it("falls back to path-order grouping with no deps", async () => {
    const s = scene({
      files: Object.fromEntries(
        Object.keys(hubFiles).map((rel) => [rel, `export function x(): void {}\n`]),
      ),
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: null,
    });
    const result = await runIndexGeneration({
      workspaceRoot: root,
      mode: "full",
      options: { memoryFiles: s.memoryFiles, indexOutputBudget: 60 },
      deps: s.deps,
    });
    expect(result.files).toContain(".iflow/index/groups/src.md");
    const rootText = s.fs.get(abs(INDEX_ROOT_CARD)) ?? "";
    expect(rootText).not.toContain("Hubs");
  });
});

describe("init-index service: FRAS card validation", () => {
  /** Parse the fake envelope and mutate one card before returning it. */
  function withMutatedCard(
    ids: readonly string[],
    targetId: string,
    mutate: (card: { content: string }) => void,
  ) {
    return scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => {
        const body = JSON.parse(fullEnvelope(ids)) as {
          upsertCards: Array<{ path: string; content: string }>;
        };
        const target = body.upsertCards.find((card) => card.path === `modules/${targetId}.md`);
        if (target) mutate(target);
        return { text: JSON.stringify(body), reason: "complete" };
      },
    });
  }

  it("falls back only the missing-heading card to static without failing the batch", async () => {
    const s = withMutatedCard(FILE_IDS, "src/a.ts", (card) => {
      card.content = card.content.replace("## Contract\n", "");
    });
    const result = await runFull(s);

    expect(result.failedBatches).toBe(0);
    expect(result.calls).toBe(1);
    expect(result.degraded).toBe(true);
    expect(result.degradationReason).toContain("FRAS");
    expect(result.staticRetainedFiles).toContain("src/a.ts");

    const bad = s.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`)) ?? "";
    expect(bad).toContain("Path: src/a.ts");
    expect(bad).not.toContain("LLM summary");
    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src/b.ts.md`))).toContain("LLM summary for src/b.ts");
    expect(s.fs.get(abs(`${INDEX_DIR}/incomplete.md`))).not.toBeNull();
  });

  it("drops unresolvable Coupled/Invariants paths but keeps the card", async () => {
    const s = withMutatedCard(FILE_IDS, "src/a.ts", (card) => {
      card.content = card.content.replace(
        "- src/a.ts",
        "- src/a.ts and ../ghost.ts and src/b.ts",
      );
    });
    const result = await runFull(s);

    const card = s.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`)) ?? "";
    expect(card).toContain("LLM summary for src/a.ts");
    expect(card).not.toContain("../ghost.ts");
    expect(card).toContain("src/b.ts");
    expect(result.errors.join("\n")).toContain("无法解析");
    // A single bad reference is logged, not a reason to degrade the card.
    expect(result.failedBatches).toBe(0);
  });

  it("drops an invariant that cites no real path while keeping the card", async () => {
    const s = withMutatedCard(FILE_IDS, "src/a.ts", (card) => {
      card.content = card.content.replace("- src/a.ts keeps a stable module id.", "- Always retry on failure.");
    });
    await runFull(s);

    const card = s.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`)) ?? "";
    expect(card).toContain("LLM summary for src/a.ts");
    expect(card).not.toContain("Always retry on failure");
  });

  it("renders static and model cards with the same four FRAS headings", async () => {
    const staticScene = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: null,
    });
    await runFull(staticScene);
    const modelScene = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => ({ text: fullEnvelope(FILE_IDS), reason: "complete" }),
    });
    await runFull(modelScene);

    for (const [title] of [
      ["Responsibility"],
      ["Coupled files"],
      ["Contract"],
      ["Invariants"],
    ] as const) {
      for (const s of [staticScene, modelScene]) {
        const card = s.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`)) ?? "";
        expect(card).toContain(`## ${title}`);
        expect((card.match(/^## /gm) ?? []).length).toBe(4);
      }
    }
  });

  it("bumps the schema version so an older manifest forces a full rebuild", async () => {
    expect(INIT_INDEX_SCHEMA_VERSION).toBeGreaterThan(1);
    const first = scene({
      files: { "src/a.ts": "export const a = 1;\n" },
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => ({ text: fullEnvelope(["src/a.ts"]), reason: "complete" }),
    });
    await runFull(first);

    const legacyRaw = (first.fs.get(abs(INDEX_MANIFEST)) ?? "").replace(
      `"version": ${INIT_INDEX_SCHEMA_VERSION}`,
      `"version": ${INIT_INDEX_SCHEMA_VERSION - 1}`,
    );
    const second = scene({
      files: { "src/a.ts": "export const a = 1;\n" },
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => ({ text: fullEnvelope(["src/a.ts"]), reason: "complete" }),
    });
    for (const [key, content] of first.fs.files) second.fs.set(key, content);
    second.fs.set(abs(INDEX_MANIFEST), legacyRaw);
    second.fs.list = [{ path: abs("src/a.ts"), rel: "src/a.ts", size: 22, mtimeMs: 2 }];

    const result = await runIndexGeneration({
      workspaceRoot: root,
      mode: "incremental",
      options: { memoryFiles: second.memoryFiles },
      deps: second.deps,
    });
    expect(result.mode).toBe("full");
    expect(result.errors.join("\n")).toContain("schema");
    const manifest = parseManifest(second.fs.get(abs(INDEX_MANIFEST)));
    if (manifest.ok) expect(manifest.manifest.version).toBe(INIT_INDEX_SCHEMA_VERSION);
  });

  it("keeps zero-diff incremental runs byte-silent with FRAS cards", async () => {
    const files = { "src/a.ts": "export const a = 1;\n" };
    const first = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => ({ text: fullEnvelope(["src/a.ts"]), reason: "complete" }),
    });
    await runFull(first);
    const manifestAfter = first.fs.get(abs(INDEX_MANIFEST));
    const cardAfter = first.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`));

    const second = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => ({ text: JSON.stringify({ upsertCards: [], removePaths: [] }), reason: "complete" }),
    });
    for (const [key, content] of first.fs.files) second.fs.set(key, content);
    second.fs.list = [{ path: abs("src/a.ts"), rel: "src/a.ts", size: 22, mtimeMs: 2 }];
    const opts = {
      workspaceRoot: root,
      mode: "incremental" as const,
      options: { memoryFiles: second.memoryFiles },
      deps: second.deps,
    };
    await runIndexGeneration(opts);
    const writesAfter = second.fs.writes.length;
    const again = await runIndexGeneration(opts);
    expect(again.written).toEqual([]);
    expect(second.fs.writes.length).toBe(writesAfter);
    expect(second.fs.get(abs(INDEX_MANIFEST))).toBe(manifestAfter);
    expect(second.fs.get(abs(`${INDEX_DIR}/modules/src/a.ts.md`))).toBe(cardAfter);
  });
});

describe("init-index service: repo-wide fact invariants (P0)", () => {
  const p0Files: Record<string, string> = {
    "src/a.ts": "export function alpha(): void {}\n",
    "src/b.ts": "import { alpha } from './a.js';\nexport function beta(): void { alpha(); }\n",
    "src/c.ts": "export class Gamma {}\n",
  };

  it("keeps symbols.md/deps.md repo-wide when every batch emits them", async () => {
    let batchNo = 0;
    const s = scene({
      files: p0Files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => {
        batchNo += 1;
        const body = JSON.parse(batchEnvelope(prompt)) as Record<string, unknown>;
        body.symbols = `# Symbol Index\n- MODEL_SYMBOLS_${batchNo} | function | fake\n`;
        body.deps = `# Dependency Edges\n- MODEL_DEPS_${batchNo} | x | import | fake\n`;
        return { text: JSON.stringify(body), reason: "complete" };
      },
    });

    const result = await runBatched(s, { enrichBatchFiles: 1 });
    expect(result.batches).toBe(3);
    expect(result.degraded).toBe(false);

    const symbols = s.fs.get(abs(`${INDEX_DIR}/symbols.md`)) ?? "";
    for (const name of ["alpha", "beta", "Gamma"]) expect(symbols).toContain(name);
    expect(symbols).not.toContain("MODEL_SYMBOLS");

    const deps = s.fs.get(abs(`${INDEX_DIR}/deps.md`)) ?? "";
    expect(deps).toContain("src/b.ts");
    expect(deps).toContain("./a.js");
    expect(deps).not.toContain("MODEL_DEPS");
  });

  it("drops root/symbols/deps/incomplete overrides from a partial batch", async () => {
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => {
        const body = JSON.parse(fullEnvelope(FILE_IDS)) as Record<string, unknown>;
        body.root = [
          "# Project Index",
          "",
          "## Modules",
          "",
          "- MODEL_ROOT_PARTIAL — partial batch summary",
          "`modules/src/a.ts.md`",
          "",
        ].join("\n");
        body.symbols = "# Symbol Index\n- MODEL_SYMBOLS_PARTIAL | function | fake\n";
        body.deps = "# Dependency Edges\n- MODEL_DEPS_PARTIAL | x | import | fake\n";
        body.incomplete = "MODEL_INCOMPLETE_PARTIAL";
        return { text: JSON.stringify(body), reason: "timeout" };
      },
    });

    const result = await runFull(s);
    expect(result.degraded).toBe(true);

    const root = s.fs.get(abs(INDEX_ROOT_CARD)) ?? "";
    expect(root).not.toContain("MODEL_ROOT_PARTIAL");
    expect(root).toContain("## Modules");
    expect(root).toContain("`modules/src/a.ts.md`");
    const symbols = s.fs.get(abs(`${INDEX_DIR}/symbols.md`)) ?? "";
    expect(symbols).not.toContain("MODEL_SYMBOLS_PARTIAL");
    expect(symbols).toContain("run");
    expect(symbols).toContain("Engine");
    const deps = s.fs.get(abs(`${INDEX_DIR}/deps.md`)) ?? "";
    expect(deps).not.toContain("MODEL_DEPS_PARTIAL");
    expect(s.fs.get(abs(`${INDEX_DIR}/incomplete.md`))).not.toContain("MODEL_INCOMPLETE_PARTIAL");
  });

  it("falls back to the static root when the model root lacks reachable pointers", async () => {
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => {
        const body = JSON.parse(fullEnvelope(FILE_IDS)) as Record<string, unknown>;
        body.root = [
          "# Project Index",
          "",
          "## Modules",
          "",
          "- MODEL_ROOT_NO_POINTER — summary without pointers",
          "",
        ].join("\n");
        return { text: JSON.stringify(body), reason: "complete" };
      },
    });

    const result = await runFull(s);
    expect(result.degraded).toBe(false);
    const root = s.fs.get(abs(INDEX_ROOT_CARD)) ?? "";
    expect(root).not.toContain("MODEL_ROOT_NO_POINTER");
    expect(root).toContain("## Modules");
    const references = extractIndexReferences(root);
    expect(references.length).toBeGreaterThan(0);
    expect(checkIndexReferences(root, result.files, INDEX_ROOT_CARD).ok).toBe(true);
    // The static root never carries an `@` import (that would inline).
    expect(extractPointers(root)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Root references emitted with the source file's original casing must still
// resolve to the lowercase module-card ids that are actually written to disk.
// ---------------------------------------------------------------------------

describe("init-index service: root reference case normalization", () => {
  const card = `${INDEX_DIR}/modules/webview/src/components/initindexskipbar.tsx.md`;
  // References inside root.md are relative to `.iflow/index/`.
  const camelPointer = `modules/webview/src/components/InitIndexSkipBar.tsx.md`;

  it("treats a differently-cased reference to an existing card as reachable", () => {
    const check = checkIndexReferences(`\`${camelPointer}\``, [card], INDEX_ROOT_CARD);
    expect(check.ok).toBe(true);
    expect(check.missing).toEqual([]);
    expect(check.reachable).toEqual([camelPointer]);
  });

  it("still reports a genuinely missing reference as unreachable", () => {
    const missingPointer = `modules/webview/src/components/InitIndexSkipBarr.tsx.md`;
    const check = checkIndexReferences(
      `\`${camelPointer}\`\n\`${missingPointer}\``,
      [card],
      INDEX_ROOT_CARD,
    );
    expect(check.ok).toBe(false);
    expect(check.reachable).toEqual([camelPointer]);
    expect(check.missing).toEqual([missingPointer]);
  });

  it("adopts a model root whose references preserve CamelCase source paths", async () => {
    const camelFiles: Record<string, string> = {
      "webview/src/components/InitIndexSkipBar.tsx": "export function A(): void {}\n",
      "webview/src/components/OtherThing.tsx": "export function B(): void {}\n",
    };
    const ids = [
      "webview/src/components/initindexskipbar.tsx",
      "webview/src/components/otherthing.tsx",
    ];
    const s = scene({
      files: camelFiles,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => {
        const body = JSON.parse(fullEnvelope(ids)) as Record<string, unknown>;
        body.root = [
          "# Project Index",
          "",
          "- MODEL_ROOT_CAMEL — summary with original source casing",
          "",
          "## Modules",
          "",
          `\`modules/webview/src/components/InitIndexSkipBar.tsx.md\``,
          `\`modules/webview/src/components/OtherThing.tsx.md\``,
          "",
        ].join("\n");
        return { text: JSON.stringify(body), reason: "complete" };
      },
    });

    const result = await runFull(s);
    expect(result.degraded).toBe(false);
    const rootText = s.fs.get(abs(INDEX_ROOT_CARD)) ?? "";
    expect(rootText).toContain("MODEL_ROOT_CAMEL");
    // Matching folds case; the model's bytes are adopted verbatim.
    expect(rootText).toContain(camelPointer);
    expect(extractPointers(rootText)).toEqual([]);
    expect(checkIndexReferences(rootText, result.files, INDEX_ROOT_CARD).ok).toBe(true);
    expect(s.fs.get(abs(`${INDEX_DIR}/incomplete.md`))).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// P1 diagnostics: manifest stats, deep-outline exports, card content↔symbols
// ---------------------------------------------------------------------------

describe("init-index service: P1 diagnostics and card consistency", () => {
  it("persists stopReason/batches/completedBatches/partialBatches/degradedReasons into the manifest", async () => {
    const files = manyFiles(24); // 3 deterministic batches of 8
    let call = 0;
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => {
        call += 1;
        if (call === 1) {
          // Accepted-but-partial first batch: usable text, reason=timeout,
          // zero cards so the tiny cumulative budget does not stop it early.
          return { text: JSON.stringify({ upsertCards: [], removePaths: [] }), reason: "timeout" };
        }
        return { text: batchEnvelope(prompt), reason: "complete" };
      },
    });
    const result = await runBatched(s, { enrichConcurrency: 1, enrichmentTokenBudget: 1 });

    expect(result.batches).toBe(3);
    expect(result.enrichmentStopReason).toBe("enrichmentTokenBudgetExceeded");
    const parsed = parseManifest(s.fs.get(abs(INDEX_MANIFEST)) ?? "");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const stats = parsed.manifest.stats;
    expect(stats.stopReason).toBe("enrichmentTokenBudgetExceeded");
    expect(stats.batches).toBe(3);
    expect(stats.completedBatches).toBe(1);
    expect(stats.partialBatches?.map((p) => p.index)).toEqual([1]);
    expect(stats.partialBatches?.[0]?.reason).toBeTruthy();
    expect(stats.incomplete).toBe(true);
    // Partial timeout AND the later budget stop are both recorded.
    expect(stats.degradedReasons?.length).toBeGreaterThanOrEqual(2);
  });

  it("keeps deep exported symbols ahead of the leading body window in outlines", () => {
    const body = Array.from({ length: 600 }, (_, i) => `const local${i} = ${i};`).join("\n");
    const text = `${body}\nexport async function queryModelIds(repo: string): Promise<string[]> { return [repo]; }\n`;
    const outline = buildEnrichmentOutline({ rel: "src/acp/models-query.ts", text });
    expect(outline.length).toBeLessThanOrEqual(ENRICH_FILE_OUTLINE_CHARS);
    expect(outline).toContain("queryModelIds");
    // The export (line 601) reaches the prompt before the first body line.
    expect(outline.indexOf("queryModelIds")).toBeLessThan(outline.indexOf("local0"));
  });

  it("rejects a well-formed card whose Contract names a different symbol and falls back to static", async () => {
    const files: Record<string, string> = {
      "src/models-query.ts": "export async function queryModelIds(): string[] { return []; }\n",
      "src/engine.ts": "export class Engine { start(): void {} }\n",
    };
    const mismatchedCard = [
      "# Module src/models-query.ts",
      "",
      "## Responsibility",
      "- 查询模块",
      "",
      "## Coupled files",
      "- src/models-query.ts",
      "",
      "## Contract",
      "- totallyWrongSymbol 提供对外接口。",
      "",
      "## Invariants",
      "- 保持稳定。",
      "",
    ].join("\n");
    // Chinese prose that mentions only the file basename — tolerated.
    const tolerantCard = [
      "# Module src/engine.ts",
      "",
      "## Responsibility",
      "- 引擎模块",
      "",
      "## Coupled files",
      "- src/engine.ts",
      "",
      "## Contract",
      "- 该模块以 engine 为基名，负责稳定接口。",
      "",
      "## Invariants",
      "- 保持稳定。",
      "",
    ].join("\n");
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => {
        const body = JSON.parse(batchEnvelope(prompt)) as {
          upsertCards: Array<{ path: string; content: string }>;
        };
        for (const card of body.upsertCards) {
          if (card.path === "modules/src/models-query.ts.md") card.content = mismatchedCard;
          if (card.path === "modules/src/engine.ts.md") card.content = tolerantCard;
        }
        return { text: JSON.stringify(body), reason: "complete" };
      },
    });
    const result = await runBatched(s, { enrichConcurrency: 1 });
    expect(result.degraded).toBe(true);
    expect(result.calls).toBeGreaterThan(result.batches); // targeted per-card retry
    expect(result.staticRetainedFiles).toContain("src/models-query.ts");
    const queryCard = s.fs.get(abs(`${INDEX_DIR}/modules/src/models-query.ts.md`)) ?? "";
    expect(queryCard).toContain("Path: src/models-query.ts");
    expect(queryCard).not.toContain("totallyWrongSymbol");
    // The basename-only Chinese card is NOT a false positive.
    const engineCard = s.fs.get(abs(`${INDEX_DIR}/modules/src/engine.ts.md`)) ?? "";
    expect(engineCard).toContain("该模块以 engine 为基名");
    expect(engineCard).not.toContain("静态提取生成");
    const parsed = parseManifest(s.fs.get(abs(INDEX_MANIFEST)) ?? "");
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.manifest.stats.degradedReasons?.join("\n")).toContain("不一致");
    }
  });
});

// ---------------------------------------------------------------------------
// Regression: a structurally valid but partial model root must not replace the
// repo-wide static root (the 3-card root seen in the wild left every group
// unreachable). Both full and incremental paths share the guard.
// ---------------------------------------------------------------------------
describe("init-index service: root coverage guard", () => {
  /** 40 long-named files across 4 top-level dirs: the flat root blows the
   * 1K budget, the grouped static root fits, every batch stays small. */
  function guardFiles(count: number): Record<string, string> {
    const dirs = ["src/core", "src/ui", "docs/guides", "tests/unit", "scripts/tools"];
    const files: Record<string, string> = {};
    for (let i = 0; i < count; i++) {
      const dir = dirs[i % dirs.length]!;
      files[`${dir}/module_${String(i).padStart(3, "0")}_with_a_long_descriptive_name.ts`] =
        `export function f${i}(): number { return ${i}; }\n`;
    }
    return files;
  }

  const files = guardFiles(40);
  const groupDirs = ["docs", "scripts", "src", "tests"] as const;
  const groupReferences = groupDirs.map((dir) => `\`groups/${makeModuleId(dir)}.md\``);
  const rootBudget = 1_000;

  /** The real defect shape: `## Modules` + 3 reachable top-level-style cards,
   * but zero group references and only 3/40 cards covered. */
  const partialRoot = [
    "# Project Index",
    "",
    "- Module count: 3",
    "- 来源: model-partial",
    "",
    "## Modules",
    "",
    ...Object.keys(files)
      .slice(0, 3)
      .flatMap((rel) => [
        `- ${rel} — 摘要`,
        `\`modules/${makeModuleId(rel)}.md\``,
        "",
      ]),
    "`symbols.md`",
    "`deps.md`",
    "",
  ].join("\n");

  /** A complete repo-wide root expressed through every group file. */
  const fullGroupRoot = [
    "# Project Index",
    "",
    "- Module count: 40",
    "- 来源: model-full-groups",
    "",
    "## Groups",
    "",
    ...groupReferences,
    "",
    "`symbols.md`",
    "`deps.md`",
    "",
  ].join("\n");

  function withRoot(prompt: string, root: string): string {
    const body = JSON.parse(batchEnvelope(prompt)) as Record<string, unknown>;
    body.root = root;
    return JSON.stringify(body);
  }

  /** Follow every reference from the final root, expanding group files, and
   * require every generated module card to be reachable. */
  function expectAllCardsReachable(
    result: Awaited<ReturnType<typeof runIndexGeneration>>,
    fs: FakeIndexFs,
  ): void {
    const rootText = fs.get(abs(INDEX_ROOT_CARD)) ?? "";
    // Incremental runs do not re-emit unchanged cards/groups, so reachability
    // must be judged against final on-disk state, not this run's write list.
    expect(result.files.length).toBeGreaterThan(0);
    const seen = new Set<string>();
    const cards = new Set<string>();
    const visit = (text: string, fromRelPath: string): void => {
      for (const raw of extractIndexReferences(text)) {
        const reference = resolveIndexPointer(fromRelPath, raw);
        if (seen.has(reference)) continue;
        seen.add(reference);
        expect(fs.get(abs(reference))).not.toBeNull();
        if (reference.startsWith(`${INDEX_DIR}/groups/`)) visit(fs.get(abs(reference)) ?? "", reference);
        else if (reference.startsWith(`${INDEX_DIR}/modules/`)) cards.add(reference);
      }
    };
    visit(rootText, INDEX_ROOT_CARD);
    for (const rel of Object.keys(files)) {
      expect(cards.has(`${INDEX_DIR}/modules/${makeModuleId(rel)}.md`)).toBe(true);
    }
    expect(cards.size).toBe(Object.keys(files).length);
  }

  it("rejects a partial model root in full mode and falls back to the static grouped root", async () => {
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => ({ text: withRoot(prompt, partialRoot), reason: "complete" }),
    });
    const result = await runIndexGeneration({
      workspaceRoot: root,
      mode: "full",
      options: { memoryFiles: s.memoryFiles, indexOutputBudget: rootBudget },
      deps: s.deps,
    });

    const rootText = s.fs.get(abs(INDEX_ROOT_CARD)) ?? "";
    // Deterministic grouped root adopted: model marker gone, all groups present.
    expect(rootText).not.toContain("model-partial");
    expect(rootText).toContain("## Groups");
    expect(rootText).toContain(`- Module count: ${Object.keys(files).length}`);
    for (const reference of groupReferences) expect(rootText).toContain(reference);
    expectAllCardsReachable(result, s.fs);
  });

  it("adopts a model root that references every group", async () => {
    const s = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => ({ text: withRoot(prompt, fullGroupRoot), reason: "complete" }),
    });
    const result = await runIndexGeneration({
      workspaceRoot: root,
      mode: "full",
      options: { memoryFiles: s.memoryFiles, indexOutputBudget: rootBudget },
      deps: s.deps,
    });

    const rootText = s.fs.get(abs(INDEX_ROOT_CARD)) ?? "";
    expect(rootText).toContain("model-full-groups");
    // Not replaced by the budget fallback — the model root is genuinely adopted.
    expect(result.rootTokens).toBeLessThanOrEqual(rootBudget);
    expectAllCardsReachable(result, s.fs);
  });

  it("enforces the same guard in incremental mode", async () => {
    const first = scene({
      files,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async (prompt) => ({ text: batchEnvelope(prompt), reason: "complete" }),
    });
    await runIndexGeneration({
      workspaceRoot: root,
      mode: "full",
      options: { memoryFiles: first.memoryFiles, indexOutputBudget: rootBudget },
      deps: first.deps,
    });
    const staticRootText = first.fs.get(abs(INDEX_ROOT_CARD)) ?? "";
    expect(staticRootText).toContain("## Groups");

    const changedRel = Object.keys(files)[0]!;
    const changed: Record<string, string> = { ...files, [changedRel]: "export function f0(): number { return 99; }\n" };
    const second = scene({
      files: changed,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => ({
        text: JSON.stringify({
          upsertCards: [
            {
              path: `modules/${makeModuleId(changedRel)}.md`,
              content: frasCard(makeModuleId(changedRel), "UPDATED"),
            },
          ],
          removePaths: [],
          root: partialRoot,
        }),
        reason: "complete",
      }),
    });
    for (const [key, content] of first.fs.files) second.fs.set(key, content);
    for (const [rel, content] of Object.entries(changed)) second.fs.set(abs(rel), content);
    second.fs.list = Object.entries(changed).map(([rel, content]) => ({
      path: abs(rel),
      rel,
      size: content.length,
      mtimeMs: 2,
    }));

    const result = await runIndexGeneration({
      workspaceRoot: root,
      mode: "incremental",
      options: { memoryFiles: second.memoryFiles, indexOutputBudget: rootBudget },
      deps: second.deps,
    });

    // The partial model root never landed: root bytes are the grouped static
    // root from the first run, with every group still reachable.
    const rootText = second.fs.get(abs(INDEX_ROOT_CARD)) ?? "";
    expect(rootText).toBe(staticRootText);
    expect(rootText).toContain("## Groups");
    expect(rootText).not.toContain("model-partial");
    expect(second.fs.get(abs(`${INDEX_DIR}/modules/${makeModuleId(changedRel)}.md`))).toContain(
      "UPDATED",
    );
    expectAllCardsReachable(result, second.fs);
  });
});

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Regression: the v3 index used `@` imports for every intra-index link
// (root.md → @groups/*.md → @../modules/*.md). The vendored CLI's `sfr()`
// recursively inlines `@<path>` tokens (maxDepth 5, resolved against the
// containing file's directory), so starting from the single AGENTS.md entry it
// pulled the ENTIRE module-card tree into the prompt and blew the context
// window (~1M chars here). The v4 contract makes every intra-index reference a
// backticked plain-text path; the CLI's `Hmi()` only collects `@` tokens and
// `Wmi()` skips codespans, so only root.md is inlined. These tests simulate
// `sfr()` and prove the inline volume is bounded.
// ---------------------------------------------------------------------------
describe("init-index service: CLI inline budget (v4)", () => {
  /** Mirror the CLI's `sfr()` tree mode closely enough for a budget proof:
   * collect `@`-prefixed imports only (via `extractPointers`; backticked paths
   * are codespans and are never collected), resolve each relative to the
   * containing file's directory, read + recurse up to depth 5. Returns the set
   * of visited workspace-relative paths and the total characters inlined. */
  function inlineFromCli(
    read: (rel: string) => string | null,
    startRel: string,
    maxDepth = 5,
  ): { visited: string[]; chars: number } {
    const visited: string[] = [];
    const seen = new Set<string>();
    let chars = 0;
    const visit = (rel: string, depth: number): void => {
      const canon = resolveIndexPointer("", rel);
      if (seen.has(canon) || depth > maxDepth) return;
      seen.add(canon);
      const content = read(canon);
      if (content == null) return;
      visited.push(canon);
      chars += content.length;
      for (const raw of extractPointers(content)) visit(resolveIndexPointer(canon, raw), depth + 1);
    };
    visit(startRel, 0);
    return { visited, chars };
  }

  it("inlines only AGENTS.md's root.md entry, never the module cards", async () => {
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n\n- keep me\n" },
      complete: null,
    });
    await runFull(s);

    const memory = s.fs.get(abs("AGENTS.md")) ?? "";
    const injected = readManagedIndexPointers(memory);
    // Exactly one `@` import in the whole index: the AGENTS.md entry.
    expect(injected).toEqual([INDEX_POINTER]); // .iflow/index/root.md

    // Start from the AGENTS.md body (its only `@` token is the root entry).
    const { visited, chars } = inlineFromCli(
      (rel) => s.fs.get(abs(rel)),
      "AGENTS.md",
    );
    expect(visited).toContain(INDEX_ROOT_CARD);
    // No module card, no detail file — the backticked references are inert.
    for (const id of FILE_IDS) expect(visited).not.toContain(cardIndexPath(id));
    expect(visited).not.toContain(`${INDEX_DIR}/symbols.md`);
    expect(visited).not.toContain(`${INDEX_DIR}/deps.md`);
    // Only AGENTS.md + root.md are inlined; total stays far under any blow-up.
    expect(visited.sort()).toEqual(["AGENTS.md", INDEX_ROOT_CARD].sort());
    expect(chars).toBeLessThan(30_000);

    // Contrast: the sum of every module card (what v3 would have inlined) is
    // an order of magnitude larger than what is actually inlined now.
    let cardChars = 0;
    for (const id of FILE_IDS) cardChars += (s.fs.get(abs(cardIndexPath(id))) ?? "").length;
    expect(cardChars).toBeGreaterThan(chars);
  });

  it("a grouped root still inlines only root.md, never group or card files", async () => {
    const hubFiles: Record<string, string> = {
      "src/hub.ts": "export function hub(): void {}\n",
      "src/a.ts": "import { hub } from './hub.js';\nexport function a(): void { hub(); }\n",
      "src/b.ts": "import { hub } from './hub.js';\nexport function b(): void { hub(); }\n",
    };
    const lineTokenizer: Tokenizer = (text) => text.split(/\r?\n/).length;
    const s = scene({
      files: hubFiles,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: null,
      tokenizer: lineTokenizer,
    });
    await runIndexGeneration({
      workspaceRoot: root,
      mode: "full",
      options: { memoryFiles: s.memoryFiles, indexOutputBudget: 8 },
      deps: s.deps,
    });
    const rootText = s.fs.get(abs(INDEX_ROOT_CARD)) ?? "";
    expect(rootText).toContain("## Groups");
    // The grouped root carries backticked references, not `@` imports.
    expect(extractPointers(rootText)).toEqual([]);

    // Inlining the grouped root yields only itself — no group file, no card.
    const { visited } = inlineFromCli((rel) => s.fs.get(abs(rel)), INDEX_ROOT_CARD);
    expect(visited).toEqual([INDEX_ROOT_CARD]);
    expect(visited.some((rel) => rel.startsWith(`${INDEX_DIR}/groups/`))).toBe(false);
    for (const rel of Object.keys(hubFiles)) {
      expect(visited).not.toContain(cardIndexPath(makeModuleId(rel)));
    }
  });

  it("fully rebuilds a legacy v3 index so its recursive @ imports are gone", async () => {
    const legacyFiles: Record<string, string> = {
      "src/a.ts": "export function a(): void {}\n",
      "src/b.ts": "export function b(): void {}\n",
    };
    const s = scene({
      files: legacyFiles,
      memory: { "AGENTS.md": "# 记忆\n" },
      complete: async () => ({ text: fullEnvelope(["src/a.ts", "src/b.ts"]), reason: "complete" }),
    });
    // Seed a previous-schema manifest plus a root.md carrying the OLD
    // workspace-relative `@` import and a legacy card with an `@` footer — the
    // exact shape that recursively inlined. Incremental mode must detect the
    // schema mismatch, force a full rebuild, and emit backtick references.
    s.fs.set(
      abs(INDEX_MANIFEST),
      JSON.stringify({
        version: INIT_INDEX_SCHEMA_VERSION - 1,
        generatedAt: "2020-01-01T00:00:00.000Z",
        model: null,
        inputFingerprint: "legacy",
        modules: [{ id: "legacy", path: "legacy", hash: "h" }],
        aliases: {},
        stats: { tokens: 0, calls: 0, cacheHitRate: 1, incomplete: false },
      }),
    );
    s.fs.set(
      abs(INDEX_ROOT_CARD),
      "# Project Index\n\n## Modules\n@.iflow/index/modules/legacy.md\n",
    );
    s.fs.set(
      abs(`${INDEX_DIR}/modules/legacy.md`),
      "## Responsibility\n- legacy\n\n## Coupled files\n- legacy\n\n## Contract\n- legacy\n\n## Invariants\n- legacy\n\n@../../symbols.md\n",
    );

    const result = await runIndexGeneration({
      workspaceRoot: root,
      mode: "incremental",
      options: { memoryFiles: s.memoryFiles },
      deps: s.deps,
    });
    expect(result.mode).toBe("full");
    expect(result.errors.some((e) => e.includes("schema"))).toBe(true);

    const rootText = s.fs.get(abs(INDEX_ROOT_CARD)) ?? "";
    // The old `@` import is gone; the card is referenced with backticks.
    expect(extractPointers(rootText)).toEqual([]);
    expect(rootText).toContain("`modules/src/a.ts.md`");
    // Inlining from AGENTS.md reaches root.md only — the rebuilt cards are
    // backticked and inert.
    const { visited } = inlineFromCli((rel) => s.fs.get(abs(rel)), "AGENTS.md");
    expect(visited).toContain(INDEX_ROOT_CARD);
    expect(visited).not.toContain(cardIndexPath("src/a.ts"));
    expect(visited).not.toContain(`${INDEX_DIR}/modules/legacy.md`);
  });
});