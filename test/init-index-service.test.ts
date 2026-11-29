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
  createVscodeIndexFs,
  filterIndexFiles,
  parseIndexEnvelope,
  readManagedIndexPointers,
  resolveIndexPath,
  runIndexGeneration,
  setManagedIndexBlock,
  validateIndexCardPath,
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
import { parseManifest, type Tokenizer } from "../shared/init-index.js";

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
  const completion =
    options.complete === undefined
      ? null
      : options.complete === null
        ? null
        : async (prompt: string, opts: { timeoutMs: number; idleMs: number }) => {
            prompts.push(prompt);
            return options.complete!(prompt, opts);
          };
  const deps: IndexGenerationDeps = {
    fs,
    complete: completion,
    now: options.now ?? (() => new Date("2026-01-01T00:00:00.000Z")),
    tokenizer: options.tokenizer,
  };
  return { fs, deps, memoryFiles, prompts };
}

/** A deterministic full envelope whose root points at every generated card. */
function fullEnvelope(moduleIds: readonly string[], fence = false): string {
  const body = JSON.stringify({
    root: [
      "# 项目索引",
      "",
      `- 模块数: ${moduleIds.length}`,
      "",
      ...moduleIds.flatMap((id) => [
        `- ${id} — 摘要`,
        `@${INDEX_DIR}/modules/${id}.md`,
        "",
      ]),
    ].join("\n"),
    moduleCards: moduleIds.map((id) => ({
      path: `modules/${id}.md`,
      content: `# 模块 ${id}\n\nLLM summary for ${id}\n`,
    })),
    symbols: "# 符号索引\n- run | function | llm-generated\n",
    deps: "# 依赖边\n- src/a.ts | src/b.ts | import | src/a.ts:1\n",
    incomplete: null,
  });
  return fence ? `\`\`\`json\n${body}\n\`\`\`` : body;
}

const SOURCE_FILES: Record<string, string> = {
  "README.md": "# Demo\n\nBuild and test commands go here.\n",
  "src/a.ts": "export function run(x: number): number { return x; }\n",
  "src/b.ts": "export class Engine { start(): void {} }\n",
};

const FULL_IDS = ["(root)", "src"];

function runFull(s: ReturnType<typeof scene>, memoryFiles = s.memoryFiles) {
  return runIndexGeneration({
    workspaceRoot: root,
    mode: "full",
    options: { memoryFiles },
    deps: s.deps,
  });
}

describe("init-index service: full generation", () => {
  it("writes the expected index file set and injects the pointer", async () => {
    const s = scene({
      files: SOURCE_FILES,
      memory: { "AGENTS.md": "# 项目记忆\n\n## 约定\n\n- keep me\n" },
      complete: async () => ({ text: fullEnvelope(FULL_IDS), reason: "complete" }),
    });
    const result = await runFull(s);

    expect(result.degraded).toBe(false);
    expect(result.degradationReason).toBeNull();
    expect(result.calls).toBe(1);
    expect(result.files).toContain(INDEX_MANIFEST);
    expect(result.files).toContain(INDEX_ROOT_CARD);
    expect(result.files).toContain(`${INDEX_DIR}/symbols.md`);
    expect(result.files).toContain(`${INDEX_DIR}/deps.md`);
    expect(result.files).toContain(`${INDEX_DIR}/modules/src.md`);
    expect(result.written).toContain(`${INDEX_DIR}/modules/src.md`);
    expect(result.written).toContain("AGENTS.md");

    expect(s.fs.get(abs(`${INDEX_DIR}/modules/src.md`))).toContain("LLM summary for src");
    expect(s.fs.get(abs(INDEX_ROOT_CARD))).toContain("@.iflow/index/modules/src.md");
    const manifest = parseManifest(s.fs.get(abs(INDEX_MANIFEST)));
    expect(manifest.ok).toBe(true);
    if (manifest.ok) {
      expect(manifest.manifest.version).toBe(1);
      expect(manifest.manifest.modules.map((m) => m.id)).toEqual(["(root)", "src"]);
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
      complete: async () => ({ text: fullEnvelope(FULL_IDS), reason: "complete" }),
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
      complete: async () => ({ text: fullEnvelope(FULL_IDS), reason: "complete" }),
    });
    await runFull(s);
    expect(s.prompts).toHaveLength(1);
    const prompt = s.prompts[0] ?? "";
    expect(prompt).toContain("README.md");
    expect(prompt).toContain("Build and test commands go here.");
    expect(prompt).not.toContain("{{tree}}");
    expect(prompt).not.toContain("{{excerpts}}");
  });
});

describe("init-index service: incremental generation", () => {
  it("rewrites only added/changed cards and deletes removed ones", async () => {
    const initial: Record<string, string> = {
      "src/a.ts": "export function run(): void {}\n",
      "src/b.ts": "export class Engine {}\n",
      "docs/readme.md": "# Guide\n",
    };
    const first = scene({
      files: initial,
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({ text: fullEnvelope(["docs", "src"]), reason: "complete" }),
    });
    await runFull(first);
    const srcCard = first.fs.get(abs(`${INDEX_DIR}/modules/src.md`));
    const docsCard = first.fs.get(abs(`${INDEX_DIR}/modules/docs.md`));
    expect(srcCard).toContain("LLM summary for src");
    expect(docsCard).toContain("LLM summary for docs");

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
            { path: "modules/src.md", content: "# 模块 src\n\nUPDATED\n" },
            { path: "modules/tests.md", content: "# 模块 tests\n\nNEW\n" },
          ],
          removePaths: ["modules/docs.md"],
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
    expect(result.written).toContain(`${INDEX_DIR}/modules/src.md`);
    expect(result.written).toContain(`${INDEX_DIR}/modules/tests.md`);
    expect(result.written).not.toContain(`${INDEX_DIR}/modules/docs.md`);
    expect(result.written).not.toContain(INDEX_ROOT_CARD);
    expect(result.written).not.toContain(`${INDEX_DIR}/symbols.md`);
    expect(result.removed).toContain(`${INDEX_DIR}/modules/docs.md`);
    expect(second.fs.get(abs(`${INDEX_DIR}/modules/src.md`))).toContain("UPDATED");
    expect(second.fs.get(abs(`${INDEX_DIR}/modules/tests.md`))).toContain("NEW");
    expect(second.fs.get(abs(`${INDEX_DIR}/modules/docs.md`))).toBeNull();
    // Unchanged docs-only card and root card keep their original bytes.
    expect(second.fs.get(abs(INDEX_ROOT_CARD))).toBe(first.fs.get(abs(INDEX_ROOT_CARD)));
    const manifest = parseManifest(second.fs.get(abs(INDEX_MANIFEST)));
    if (manifest.ok) {
      expect(manifest.manifest.modules.map((m) => m.id)).toEqual(["src", "tests"]);
    }
  });

  it("degrades incrementally: static cards for changed modules, stale cards removed", async () => {
    const first = scene({
      files: {
        "src/a.ts": "export function run(): void {}\n",
        "docs/readme.md": "# Guide\n",
      },
      memory: { "AGENTS.md": "# 项目记忆\n" },
      complete: async () => ({ text: fullEnvelope(["docs", "src"]), reason: "complete" }),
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
    second.fs.set(
      abs("src/a.ts"),
      "export function run(): number { return 2; }\n",
    );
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
    expect(second.fs.get(abs(`${INDEX_DIR}/modules/src.md`))).toContain("`src/a.ts`");
    expect(second.fs.get(abs(`${INDEX_DIR}/modules/src.md`))).toContain("符号数: 1");
    expect(second.fs.get(abs(`${INDEX_DIR}/symbols.md`))).toContain("run");
    expect(second.fs.get(abs(`${INDEX_DIR}/modules/docs.md`))).toBeNull();
    expect(second.fs.get(abs(`${INDEX_DIR}/incomplete.md`))).not.toBeNull();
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
    expect(s.fs.get(abs(INDEX_ROOT_CARD))).toContain("@.iflow/index/modules/src.md");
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
      complete: async () => ({ text: fullEnvelope(FULL_IDS, true), reason: "complete" }),
    });
    expect((await runFull(fenced)).degraded).toBe(false);
    expect(fenced.fs.get(abs(`${INDEX_DIR}/modules/src.md`))).toContain("LLM summary");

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
});

describe("init-index service: path safety", () => {
  it("validates card paths and rejects traversal / absolute paths", () => {
    expect(validateIndexCardPath("modules/src.md")).toBe(`${INDEX_DIR}/modules/src.md`);
    expect(validateIndexCardPath("modules/../evil.md")).toBeNull();
    expect(validateIndexCardPath("../evil.md")).toBeNull();
    expect(validateIndexCardPath("/etc/passwd")).toBeNull();
    expect(validateIndexCardPath("C:\\evil.md")).toBeNull();
    expect(validateIndexCardPath("root.md")).toBeNull();
    expect(() => resolveIndexPath(root, `${INDEX_DIR}/../evil.md`)).toThrow();
    expect(resolveIndexPath(root, `${INDEX_DIR}/root.md`)).toBe(abs(`${INDEX_DIR}/root.md`));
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
      `${prefix}\n\n${INDEX_MANAGED_START}\n## 项目索引\n@${INDEX_POINTER}\n${INDEX_MANAGED_END}\n`;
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

  it("honors contextFileName instead of hardcoding AGENTS.md", async () => {
    const s = scene({ files: SOURCE_FILES, complete: null, memory: {} });
    await runIndexGeneration({
      workspaceRoot: root,
      mode: "full",
      options: { memoryFiles: [], contextFileName: "CLAUDE.md" },
      deps: s.deps,
    });
    expect(s.fs.get(abs("CLAUDE.md"))).toContain(`@${INDEX_POINTER}`);
    expect(s.fs.get(abs("AGENTS.md"))).toBeNull();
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
      complete: async () => ({ text: fullEnvelope(FULL_IDS), reason: "complete" }),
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

  it("exposes a VSCode adapter without touching the filesystem at import time", () => {
    expect(typeof createVscodeIndexFs).toBe("function");
    expect(typeof createVscodeIndexFs(root).listFiles).toBe("function");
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
});
