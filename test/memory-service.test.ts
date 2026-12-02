import { describe, it, expect, afterEach } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Block, HostToWebview, MemoryFileUi, MemoryStateUi } from "../shared/messages.js";
import { MemoryConflictError, MemoryService, type MemoryServiceOptions } from "../src/memory/service.js";
import { createBackup } from "../src/memory/backup.js";
import { MEMORY_MARKER } from "../src/memory/files.js";

const dirs: string[] = [];

function tempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
});

function makeService(
  home: string,
  cwd: string,
  overrides: Partial<MemoryServiceOptions> = {},
) {
  const messages: HostToWebview[] = [];
  const service = new MemoryService({
    home,
    getCwd: () => (cwd ? cwd : null),
    getWorkspaceRoots: () => (cwd ? [cwd] : []),
    getContextFileName: () => null,
    isAutoCaptureEnabled: () => false,
    getSessionId: () => null,
    scanWorkspace: async () => ({ files: [], truncated: false }),
    readWorkspaceFile: async () => null,
    runKnowledgePrompt: async () => null,
    getModelName: () => "test-model",
    post: (message) => messages.push(message),
    openFile: () => {},
    log: { info: () => {}, warn: () => {} },
    ...overrides,
  });
  return { service, messages };
}

function lastState(messages: HostToWebview[]): MemoryStateUi {
  const state = [...messages].reverse().find((m) => m.type === "memoryState");
  if (!state || state.type !== "memoryState") throw new Error("no memoryState posted");
  return state.state;
}

function lastSaved(messages: HostToWebview[]) {
  const saved = [...messages].reverse().find((m) => m.type === "memorySaved");
  if (!saved || saved.type !== "memorySaved") throw new Error("no memorySaved posted");
  return saved;
}

function fileByPath(state: MemoryStateUi, file: string): MemoryFileUi {
  const found = state.files.find((f) => f.path === file);
  if (!found) throw new Error(`file not in state: ${file}`);
  return found;
}

describe("MemoryService", () => {
  it("reads global/project files and appends a CLI-compatible fact", async () => {
    const home = tempDir("iflow-mem-home-");
    const root = tempDir("iflow-mem-ws-");
    writeFileSync(path.join(root, "AGENTS.md"), "# Project\n", "utf8");
    writeFileSync(path.join(home, "memory.md"), "legacy\n", "utf8");
    const { service, messages } = makeService(home, root);

    await service.sendState();
    const state = lastState(messages);
    const globalPrimary = path.join(home, "AGENTS.md");
    const projectPrimary = path.join(root, "AGENTS.md");
    expect(state.globalPrimary).toBe(globalPrimary);
    expect(state.projectPrimary).toBe(projectPrimary);
    expect(state.files.some((f) => f.role === "legacy" && !f.injected)).toBe(true);

    const globalMemory = path.join(home, "memories.md");
    await service.appendFact({ scope: "global", fact: "  ---  use pnpm  ", requestId: 42 });
    const saved = lastSaved(messages);
    expect(saved.ok).toBe(true);
    expect(saved.requestId).toBe(42);
    expect(saved.path).toBe(globalMemory);
    expect(readFileSync(globalMemory, "utf8")).toBe(
      `${MEMORY_MARKER}\n- use pnpm\n`,
    );
    // The legacy global context file is never written by the memory service.
    expect(existsSync(globalPrimary)).toBe(false);

    await service.sendState();
    const after = lastState(messages);
    const file = fileByPath(after, globalMemory);
    expect(file.facts?.map((f) => f.text)).toContain("use pnpm");
  });

  it("refuses a stale-hash save and keeps the current content", async () => {
    const home = tempDir("iflow-mem-home-");
    const root = tempDir("iflow-mem-ws-");
    const project = path.join(root, "AGENTS.md");
    writeFileSync(project, "old\n", "utf8");
    const { service, messages } = makeService(home, root);

    await service.sendState();
    const original = fileByPath(lastState(messages), project);

    await service.saveFile({ path: project, content: "new\n", expectedHash: original.hash });
    expect(lastSaved(messages).ok).toBe(true);
    expect(readFileSync(project, "utf8")).toBe("new\n");

    await service.saveFile({ path: project, content: "other\n", expectedHash: original.hash });
    const conflict = lastSaved(messages);
    expect(conflict.ok).toBe(false);
    expect(conflict.conflict).toBe(true);
    expect(readFileSync(project, "utf8")).toBe("new\n");
  });

  it("deletes a parsed fact and creates a project memory file", async () => {
    const home = tempDir("iflow-mem-home-");
    const root = tempDir("iflow-mem-ws-");
    const global = path.join(home, "AGENTS.md");
    writeFileSync(global, `${MEMORY_MARKER}\n- first\n- second\n`, "utf8");
    const { service, messages } = makeService(home, root);

    await service.sendState();
    const file = fileByPath(lastState(messages), global);
    const first = file.facts?.find((f) => f.text === "first");
    expect(first).toBeDefined();

    await service.deleteFacts({ path: global, factIds: [first!.id] });
    expect(readFileSync(global, "utf8")).not.toContain("- first");
    expect(readFileSync(global, "utf8")).toContain("- second");

    await service.createProjectMemory("IFLOW.md");
    const created = path.join(root, "IFLOW.md");
    expect(readFileSync(created, "utf8")).toContain(MEMORY_MARKER);
    await service.sendState();
    expect(lastState(messages).files.some((f) => f.path === created)).toBe(true);
  });

  it("injectedContextItems includes both memories.md files but excludes the legacy memory.md", async () => {
    const home = tempDir("iflow-mem-home-");
    const root = tempDir("iflow-mem-ws-");
    // `home` already stands in for ~/.iflow in these tests.
    mkdirSync(path.join(root, ".iflow"), { recursive: true });
    writeFileSync(path.join(home, "AGENTS.md"), "GLOBAL_MARK\n", "utf8");
    writeFileSync(path.join(home, "memories.md"), "GLOBAL_MEM_MARK\n", "utf8");
    writeFileSync(path.join(home, "memory.md"), "LEGACY_MARK\n", "utf8");
    writeFileSync(path.join(root, "AGENTS.md"), "PROJECT_MARK\n", "utf8");
    writeFileSync(path.join(root, ".iflow", "memories.md"), "PROJECT_MEM_MARK\n", "utf8");
    const { service } = makeService(home, root);

    const items = await service.injectedContextItems();
    const contents = items.map((i) => i.content).join("\n");
    expect(contents).toContain("GLOBAL_MARK");
    expect(contents).toContain("PROJECT_MARK");
    expect(contents).toContain("GLOBAL_MEM_MARK");
    expect(contents).toContain("PROJECT_MEM_MARK");
    expect(contents).not.toContain("LEGACY_MARK");
    expect(items.some((i) => i.kind === "memory")).toBe(true);
    expect(items.some((i) => i.kind === "context-file")).toBe(true);
    // Global memories precede project memories in the injected stream.
    expect(contents.indexOf("GLOBAL_MEM_MARK")).toBeLessThan(
      contents.indexOf("PROJECT_MEM_MARK"),
    );
  });

  it("reports a missing project cwd instead of writing", async () => {
    const home = tempDir("iflow-mem-home-");
    const { service, messages } = makeService(home, "");
    await service.appendFact({ scope: "project", fact: "x" });
    const saved = lastSaved(messages);
    expect(saved.ok).toBe(false);
    expect(saved.error).toBeTruthy();
    // A failed write must carry the concrete reason: the webview renders this
    // string inline (role=alert) so the failure is visible, never silent.
    expect(typeof saved.error).toBe("string");
    expect((saved.error ?? "").length).toBeGreaterThan(0);
  });

  it("generates a knowledge index and toggles its managed import", async () => {
    const home = tempDir("iflow-mem-home-");
    const root = tempDir("iflow-mem-ws-");
    writeFileSync(path.join(root, "AGENTS.md"), "# Project\n\n- keep me\n", "utf8");
    writeFileSync(path.join(root, "README.md"), "# Demo\n", "utf8");
    const { service, messages } = makeService(home, root, {
      scanWorkspace: async () => ({
        files: [{ path: path.join(root, "README.md"), rel: "README.md", size: 7, mtimeMs: 1 }],
        truncated: false,
      }),
      readWorkspaceFile: async (file) => (file.endsWith("README.md") ? "# Demo\n" : null),
      runKnowledgePrompt: async () => "# 项目知识索引\n\n## 概览\n\nDemo 项目。\n",
      getModelName: () => "test-model",
    });

    await service.generateKnowledge("job-1");
    expect(
      messages.some(
        (message) => message.type === "knowledgeJob" && message.stage === "done",
      ),
    ).toBe(true);

    const index = path.join(root, ".iflow", "knowledge", "index.md");
    expect(readFileSync(index, "utf8")).toContain("Demo 项目");
    const manifest = JSON.parse(
      readFileSync(path.join(root, ".iflow", "knowledge", "manifest.json"), "utf8"),
    ) as { model: string; docs: Array<{ path: string; tokens: number }> };
    expect(manifest.model).toBe("test-model");
    expect(manifest.docs[0]?.path).toBe("index.md");
    // The state after done must not claim a generation is still running.
    expect(lastState(messages).knowledge?.generating).toBe(false);
    expect(manifest.docs[0]?.tokens).toBeGreaterThan(0);

    const memoryFile = path.join(root, "AGENTS.md");
    expect(readFileSync(memoryFile, "utf8")).toContain("@.iflow/knowledge/index.md");

    await service.sendState();
    const state = lastState(messages);
    expect(state.knowledge?.index?.injected).toBe(true);
    expect(state.knowledge?.injectedTokens ?? 0).toBeGreaterThan(0);
    expect(state.knowledge?.managedBy).toBe(memoryFile);

    await service.setKnowledgeInjection(index, false);
    expect(readFileSync(memoryFile, "utf8")).not.toContain("@.iflow/knowledge/index.md");
    await service.sendState();
    expect(lastState(messages).knowledge?.index?.injected).toBe(false);

    await service.setKnowledgeInjection(index, true);
    expect(readFileSync(memoryFile, "utf8")).toContain("@.iflow/knowledge/index.md");
  });

  it("honors contextFileName for the knowledge import target", async () => {
    const home = tempDir("iflow-memory-home-");
    const root = tempDir("iflow-memory-root-");
    const { service } = makeService(home, root, {
      getContextFileName: () => "CLAUDE.md",
      scanWorkspace: async () => ({
        files: [{ path: path.join(root, "README.md"), rel: "README.md", size: 0, mtimeMs: 0 }],
        truncated: false,
      }),
      readWorkspaceFile: async () => "# Demo\n",
      runKnowledgePrompt: async () => "# 项目知识索引\n\n## 概览\n\nDemo",
      getModelName: () => "mock-model",
    });
    await service.generateKnowledge("job-custom-name");
    expect(readFileSync(path.join(root, "CLAUDE.md"), "utf8")).toContain(
      "@.iflow/knowledge/index.md",
    );
    expect(existsSync(path.join(root, "AGENTS.md"))).toBe(false);
  });

  it("refreshes knowledge incrementally and skips when the workspace is unchanged", async () => {
    const home = tempDir("iflow-memory-home-");
    const root = tempDir("iflow-memory-root-");
    const files = [
      { path: path.join(root, "README.md"), rel: "README.md", size: 6, mtimeMs: 1 },
    ];
    const prompts: string[] = [];
    const { service, messages } = makeService(home, root, {
      scanWorkspace: async () => ({ files, truncated: false }),
      readWorkspaceFile: async () => "# Demo\n",
      runKnowledgePrompt: async (prompt) => {
        prompts.push(prompt);
        return prompts.length === 1
          ? "# 项目知识索引\n\n## 概览\n\nDemo"
          : `# 项目知识索引\n\n## 概览\n\n${"Demo v2\n".repeat(40)}`;
      },
      getModelName: () => "mock-model",
    });

    await service.generateKnowledge("job-full", "full");
    expect(prompts).toHaveLength(1);

    files[0] = { ...files[0]!, size: 7, mtimeMs: 2 };
    await service.generateKnowledge("job-inc", "incremental");
    expect(prompts).toHaveLength(2);
    expect(prompts[1]).toContain("Change summary");
    expect(prompts[1]).toContain("README.md");
    const manifest = JSON.parse(
      readFileSync(path.join(root, ".iflow", "knowledge", "manifest.json"), "utf8"),
    ) as { mode: string; sources: Array<{ rel: string; mtimeMs: number }> };
    expect(manifest.mode).toBe("incremental");
    expect(manifest.sources[0]?.mtimeMs).toBe(2);

    await service.generateKnowledge("job-noop", "incremental");
    expect(prompts).toHaveLength(2);
    expect(
      messages.some((m) => m.type === "toast" && m.message.includes("最新")),
    ).toBe(true);
  });

  it("forces a full rebuild when the workspace scan is truncated", async () => {
    const home = tempDir("iflow-memory-home-");
    const root = tempDir("iflow-memory-root-");
    const files = [
      { path: path.join(root, "README.md"), rel: "README.md", size: 6, mtimeMs: 1 },
    ];
    const prompts: string[] = [];
    const { service } = makeService(home, root, {
      scanWorkspace: async () => ({ files, truncated: true }),
      readWorkspaceFile: async () => "# Demo\n",
      runKnowledgePrompt: async (prompt) => {
        prompts.push(prompt);
        return "# 项目知识索引\n\n## 概览\n\nDemo";
      },
    });
    await service.generateKnowledge("job-full", "full");
    expect(prompts).toHaveLength(1);
    await service.generateKnowledge("job-inc", "incremental");
    expect(prompts).toHaveLength(2);
    const manifest = JSON.parse(
      readFileSync(path.join(root, ".iflow", "knowledge", "manifest.json"), "utf8"),
    ) as { truncated?: boolean };
    expect(manifest.truncated).toBe(true);
  });

  it("truncated scans cannot overwrite a manually edited index", async () => {
    const home = tempDir("iflow-memory-home-");
    const root = tempDir("iflow-memory-root-");
    const files = [
      { path: path.join(root, "README.md"), rel: "README.md", size: 6, mtimeMs: 1 },
    ];
    const prompts: string[] = [];
    const first = makeService(home, root, {
      scanWorkspace: async () => ({ files, truncated: false }),
      readWorkspaceFile: async () => "# Demo\n",
      runKnowledgePrompt: async (prompt) => {
        prompts.push(prompt);
        return "# 项目知识索引\n\n## 概览\n\nDemo";
      },
    });
    await first.service.generateKnowledge("job-full", "full");
    const indexPath = path.join(root, ".iflow", "knowledge", "index.md");
    writeFileSync(indexPath, "# 项目知识索引\n\n## 概览\n\n手工修改\n");
    // The next scan is truncated: it must still honor the baseline safety gate.
    const truncated = makeService(home, root, {
      scanWorkspace: async () => ({ files, truncated: true }),
      readWorkspaceFile: async () => "# Demo\n",
      runKnowledgePrompt: async (prompt) => {
        prompts.push(prompt);
        return "# 项目知识索引\n\n## 概览\n\nDemo v2";
      },
    });
    await truncated.service.generateKnowledge("job-truncated-edited", "incremental");
    expect(prompts).toHaveLength(1);
    expect(readFileSync(indexPath, "utf8")).toContain("手工修改");
    expect(
      truncated.messages.some((m) => m.type === "knowledgeJob" && m.stage === "error"),
    ).toBe(true);
  });

  it("still refuses a manual index when the scan is truncated", async () => {
    const home = tempDir("iflow-memory-home-");
    const root = tempDir("iflow-memory-root-");
    mkdirSync(path.join(root, ".iflow", "knowledge"), { recursive: true });
    const indexPath = path.join(root, ".iflow", "knowledge", "index.md");
    writeFileSync(indexPath, "# 手工索引\n\n不要覆盖\n");
    const prompts: string[] = [];
    const { service, messages } = makeService(home, root, {
      scanWorkspace: async () => ({
        files: [{ path: path.join(root, "README.md"), rel: "README.md", size: 1, mtimeMs: 1 }],
        truncated: true,
      }),
      readWorkspaceFile: async () => "# Demo\n",
      runKnowledgePrompt: async (prompt) => {
        prompts.push(prompt);
        return "# 项目知识索引\n\n## 概览\n\nDemo";
      },
    });
    await service.generateKnowledge("job-truncated-manual", "incremental");
    expect(prompts).toHaveLength(0);
    expect(readFileSync(indexPath, "utf8")).toContain("不要覆盖");
    expect(messages.some((m) => m.type === "knowledgeJob" && m.stage === "error")).toBe(true);
  });

  it("refuses incremental refresh when an index exists without a valid manifest", async () => {
    const home = tempDir("iflow-memory-home-");
    const root = tempDir("iflow-memory-root-");
    mkdirSync(path.join(root, ".iflow", "knowledge"), { recursive: true });
    const indexPath = path.join(root, ".iflow", "knowledge", "index.md");
    writeFileSync(indexPath, "# 手工索引\n\n不要覆盖\n");
    const prompts: string[] = [];
    const { service, messages } = makeService(home, root, {
      scanWorkspace: async () => ({
        files: [{ path: path.join(root, "README.md"), rel: "README.md", size: 1, mtimeMs: 1 }],
        truncated: false,
      }),
      readWorkspaceFile: async () => "# Demo\n",
      runKnowledgePrompt: async (prompt) => {
        prompts.push(prompt);
        return "# 项目知识索引\n\n## 概览\n\nDemo";
      },
    });
    await service.generateKnowledge("job-no-manifest", "incremental");
    expect(prompts).toHaveLength(0);
    expect(readFileSync(indexPath, "utf8")).toContain("不要覆盖");
    expect(
      messages.some(
        (m) => m.type === "knowledgeJob" && m.stage === "error",
      ),
    ).toBe(true);
  });

  it("refuses incremental refresh after the index was edited manually", async () => {
    const home = tempDir("iflow-memory-home-");
    const root = tempDir("iflow-memory-root-");
    const files = [
      { path: path.join(root, "README.md"), rel: "README.md", size: 6, mtimeMs: 1 },
    ];
    const prompts: string[] = [];
    const { service, messages } = makeService(home, root, {
      scanWorkspace: async () => ({ files, truncated: false }),
      readWorkspaceFile: async () => "# Demo\n",
      runKnowledgePrompt: async (prompt) => {
        prompts.push(prompt);
        return "# 项目知识索引\n\n## 概览\n\nDemo";
      },
    });
    await service.generateKnowledge("job-full", "full");
    const indexPath = path.join(root, ".iflow", "knowledge", "index.md");
    writeFileSync(indexPath, "# 项目知识索引\n\n## 概览\n\n手工修改\n");
    files[0] = { ...files[0]!, size: 7, mtimeMs: 2 };
    await service.generateKnowledge("job-edited", "incremental");
    expect(prompts).toHaveLength(1);
    expect(readFileSync(indexPath, "utf8")).toContain("手工修改");
    expect(
      messages.some(
        (m) => m.type === "knowledgeJob" && m.stage === "error",
      ),
    ).toBe(true);
  });

  it("detects and removes knowledge imports across the whole memory hierarchy", async () => {
    const home = tempDir("iflow-memory-home-");
    const root = tempDir("iflow-memory-root-");
    const sub = path.join(root, "sub");
    mkdirSync(sub, { recursive: true });
    mkdirSync(path.join(root, ".iflow", "knowledge"), { recursive: true });
    const indexPath = path.join(root, ".iflow", "knowledge", "index.md");
    writeFileSync(indexPath, "# 项目知识索引\n\n## 概览\n\nroot import\n");
    writeFileSync(
      path.join(root, "AGENTS.md"),
      "# Root\n\n<!-- iflow-harness:knowledge:start -->\n## 项目知识库\n@.iflow/knowledge/index.md\n<!-- iflow-harness:knowledge:end -->\n",
    );
    writeFileSync(path.join(sub, "AGENTS.md"), "# Sub\n\nkeep me\n");

    const { service, messages } = makeService(home, sub, {
      getWorkspaceRoots: () => [root],
    });
    await service.sendState();
    const first = lastState(messages);
    expect(first.knowledge?.index?.injected).toBe(true);

    await service.setKnowledgeInjection(indexPath, false);
    expect(readFileSync(path.join(root, "AGENTS.md"), "utf8")).not.toContain(
      "@.iflow/knowledge/index.md",
    );
    expect(readFileSync(path.join(sub, "AGENTS.md"), "utf8")).toContain("keep me");
    await service.sendState();
    expect(lastState(messages).knowledge?.index?.injected).toBe(false);

    await service.setKnowledgeInjection(indexPath, true);
    const subContent = readFileSync(path.join(sub, "AGENTS.md"), "utf8");
    expect(subContent).toContain("@../.iflow/knowledge/index.md");
    await service.sendState();
    expect(lastState(messages).knowledge?.index?.injected).toBe(true);
    // A second enable must be a no-op (no duplicate import line).
    await service.setKnowledgeInjection(indexPath, true);
    expect(
      readFileSync(path.join(sub, "AGENTS.md"), "utf8").split("@../.iflow/knowledge/index.md").length - 1,
    ).toBe(1);
  });

  it("gates extraction, feeds the merged prompt, and queues reviewed candidates", async () => {
    const home = tempDir("iflow-mem-home-");
    const root = tempDir("iflow-mem-ws-");
    const sessionId = "session-1";
    const { service, messages } = makeService(home, root, {
      isAutoCaptureEnabled: () => true,
      getSessionId: () => sessionId,
    });
    const blocks: Block[] = [
      { kind: "user", text: "以后用 pnpm 安装依赖" },
      { kind: "text", text: "好的，记住了。" },
    ];
    expect(service.isExtractionEligible(sessionId, blocks)).toBe(true);
    expect(service.isExtractionEligible("other-session", blocks)).toBe(false);

    const input = await service.buildExtractionInput(blocks);
    expect(input?.conversation).toContain("User: 以后用 pnpm 安装依赖");
    expect(input?.existingFacts).toEqual([]);

    const toastId = service.beginExtraction();
    // The rate-limit slot is taken by the batch that actually runs: a later
    // turn inside the 2-minute window must not extract again.
    expect(service.isExtractionEligible(sessionId, blocks)).toBe(false);
    const loadingPill = messages.find(
      (message) => message.type === "toast" && message.displayOnly === true,
    );
    if (!loadingPill || loadingPill.type !== "toast") throw new Error("no loading pill");
    expect(loadingPill.persistent).toBe(true);
    expect(loadingPill.message).toContain("可以记住的内容");
    service.finishExtraction(toastId);

    service.applyExtractionResult(
      JSON.stringify({
        facts: [
          { text: "以后用 pnpm 安装依赖", scope: "global", category: "preference", confidence: 0.9 },
        ],
      }),
      sessionId,
      input?.existingFacts ?? [],
    );
    const toast = messages.find(
      (message) => message.type === "toast" && message.action?.actionId === "memory-review",
    );
    expect(toast).toBeTruthy();
    if (!toast || toast.type !== "toast") throw new Error("no memory toast");
    expect(toast.action?.label).toBe("查看并确认");
    expect(toast.message).toBe("发现 1 条可记忆内容");
    expect(toast.sticky).toBe(true);
    expect(toast.preview).toEqual([{ text: "以后用 pnpm 安装依赖", scope: "global" }]);
    expect(toast.durationMs).toBeUndefined();
    service.reviewCandidates();
    const review = messages.find((message) => message.type === "memoryCandidates");
    expect(review?.type).toBe("memoryCandidates");
    if (review?.type !== "memoryCandidates") throw new Error("no candidates");
    expect(review.candidates[0]?.text).toBe("以后用 pnpm 安装依赖");

    await service.applyCandidates(review.candidates, sessionId);
    const globalMemory = path.join(home, "memories.md");
    expect(readFileSync(globalMemory, "utf8")).toContain("- 以后用 pnpm 安装依赖");
    expect(existsSync(path.join(home, "AGENTS.md"))).toBe(false);
  });

  it("retires the loading pill on every settle path and drops stale replies", () => {
    const home = tempDir("iflow-mem-home-");
    const root = tempDir("iflow-mem-ws-");
    const sessionId = "session-1";
    const dismissed: number[] = [];
    let toastSeq = 0;
    const { service, messages } = makeService(home, root, {
      isAutoCaptureEnabled: () => true,
      getSessionId: () => sessionId,
      sendToast: (level, message, opts) => {
        toastSeq += 1;
        messages.push({
          type: "toast",
          level,
          message,
          toastId: toastSeq,
          displayOnly: opts?.displayOnly,
          persistent: opts?.persistent,
        });
        return toastSeq;
      },
      dismissToast: (toastId) => {
        dismissed.push(toastId);
      },
    });
    const toastId = service.beginExtraction();
    const pill = messages.find(
      (message) => message.type === "toast" && message.displayOnly === true,
    );
    if (!pill || pill.type !== "toast") throw new Error("no loading pill");
    expect(pill.persistent).toBe(true);
    expect(pill.message).toContain("可以记住的内容");
    // A failed or empty merged reply still has to retire the pill, otherwise
    // the WebView sits on a stuck spinner forever.
    service.finishExtraction(toastId);
    expect(dismissed).toEqual([1]);
    expect(messages.some((message) => message.type === "toast" && message.action)).toBe(false);

    // The user switched sessions while the merged request was in flight.
    service.applyExtractionResult(
      JSON.stringify({ facts: [{ text: "另一会话的长期约定内容", scope: "global", confidence: 0.9 }] }),
      "other-session",
      [],
    );
    expect(messages.some((message) => message.type === "memoryCandidates")).toBe(false);
  });

  it("reads scoped existing memory with stable ids for the extraction prompt", async () => {
    const home = tempDir("iflow-mem-home-");
    const root = tempDir("iflow-mem-ws-");
    const global = path.join(home, "AGENTS.md");
    const project = path.join(root, "AGENTS.md");
    writeFileSync(global, `${MEMORY_MARKER}\n- 全局旧约定内容\n`, "utf8");
    writeFileSync(project, `${MEMORY_MARKER}\n- 项目旧约定内容\n`, "utf8");
    const { service } = makeService(home, root);
    const input = await service.buildExtractionInput([{ kind: "user", text: "补充一点约定" }]);
    expect(input?.existingFacts).toHaveLength(2);
    expect(input?.existingMemory).toHaveLength(2);
    expect(input?.existingMemory).toEqual(
      expect.arrayContaining([
        { id: "G1", scope: "global", text: "全局旧约定内容", path: global },
        { id: "P1", scope: "project", text: "项目旧约定内容", path: project },
      ]),
    );
  });

  it("writes new facts to dedicated memories.md, never to AGENTS.md", async () => {
    const home = tempDir("iflow-mem-home-");
    const root = tempDir("iflow-mem-ws-");
    const globalAgents = path.join(home, "AGENTS.md");
    const projectAgents = path.join(root, "AGENTS.md");
    writeFileSync(globalAgents, "# Global\n", "utf8");
    writeFileSync(projectAgents, "# Project\n", "utf8");
    const { service, messages } = makeService(home, root);

    await service.appendFact({ scope: "global", fact: "全局新约定" });
    expect(readFileSync(path.join(home, "memories.md"), "utf8")).toBe(
      `${MEMORY_MARKER}\n- 全局新约定\n`,
    );
    await service.appendFact({ scope: "project", fact: "项目新约定" });
    const projectMemory = path.join(root, ".iflow", "memories.md");
    expect(readFileSync(projectMemory, "utf8")).toBe(`${MEMORY_MARKER}\n- 项目新约定\n`);
    expect(lastSaved(messages).path).toBe(projectMemory);
    expect(readFileSync(globalAgents, "utf8")).toBe("# Global\n");
    expect(readFileSync(projectAgents, "utf8")).toBe("# Project\n");
  });

  it("reads global before project, dedupes with project winning, and keeps legacy AGENTS.md readable", async () => {
    const home = tempDir("iflow-mem-home-");
    const root = tempDir("iflow-mem-ws-");
    // `home` is the injectable ~/.iflow; `root` is the project root.
    const globalMemory = path.join(home, "memories.md");
    mkdirSync(path.join(root, ".iflow"), { recursive: true });
    const projectMemory = path.join(root, ".iflow", "memories.md");
    writeFileSync(globalMemory, `${MEMORY_MARKER}\n- shared fact\n- global only\n`, "utf8");
    writeFileSync(projectMemory, `${MEMORY_MARKER}\n- shared fact\n- project only\n`, "utf8");
    // Legacy marker sections stay readable although no new writes go there.
    writeFileSync(path.join(home, "AGENTS.md"), `${MEMORY_MARKER}\n- legacy global\n`, "utf8");
    const { service } = makeService(home, root);
    const input = await service.buildExtractionInput([{ kind: "user", text: "补充约定" }]);
    const facts = input?.existingMemory ?? [];
    const texts = facts.map((f) => f.text);
    expect(texts.filter((t) => t === "shared fact")).toHaveLength(1);
    expect(facts.find((f) => f.text === "shared fact")?.scope).toBe("project");
    expect(facts.find((f) => f.text === "shared fact")?.path).toBe(projectMemory);
    expect(texts).toContain("global only");
    expect(texts).toContain("project only");
    expect(texts).toContain("legacy global");
    // All global facts (including legacy AGENTS.md) precede project facts.
    expect(texts.indexOf("legacy global")).toBeLessThan(texts.indexOf("project only"));
  });

  it("applies an update candidate by replacing the original fact, not appending", async () => {
    const home = tempDir("iflow-mem-home-");
    const root = tempDir("iflow-mem-ws-");
    const global = path.join(home, "AGENTS.md");
    writeFileSync(global, `${MEMORY_MARKER}\n- 回答使用中文\n- 保留这一条\n`, "utf8");
    const sessionId = "session-update";
    const { service, messages } = makeService(home, root, { getSessionId: () => sessionId });
    const input = await service.buildExtractionInput([{ kind: "user", text: "补充约定" }]);
    const target = input?.existingMemory.find((fact) => fact.text === "回答使用中文");
    expect(target).toBeDefined();
    service.applyExtractionResult(
      JSON.stringify({
        facts: [
          {
            text: "回答使用中文，技术术语保留英文",
            scope: "global",
            category: "convention",
            confidence: 0.9,
            action: "update",
            targetId: target!.id,
          },
        ],
      }),
      sessionId,
      input?.existingFacts ?? [],
      input?.existingMemory ?? [],
    );
    service.reviewCandidates();
    const review = messages.find((message) => message.type === "memoryCandidates");
    if (review?.type !== "memoryCandidates") throw new Error("no candidates");
    expect(review.candidates[0]).toMatchObject({
      action: "update",
      targetId: "G1",
      targetText: "回答使用中文",
    });
    await service.applyCandidates(review.candidates, sessionId);
    const next = readFileSync(global, "utf8");
    expect(next).toContain("- 回答使用中文，技术术语保留英文");
    expect(next).toContain("- 保留这一条");
    expect(next).not.toContain("- 回答使用中文\n");
    expect(next.split(MEMORY_MARKER).length - 1).toBe(1);
    expect(messages.some((m) => m.type === "toast" && m.message.includes("已更新 1 条记忆"))).toBe(
      true,
    );
  });

  it("rewriteFacts replaces managed facts and leaves the rest of the file intact", async () => {
    const home = tempDir("iflow-mem-home-");
    const root = tempDir("iflow-mem-ws-");
    const global = path.join(home, "AGENTS.md");
    writeFileSync(
      global,
      `# Notes\n\n${MEMORY_MARKER}\n- use npm\n- keep this\n\n## Other\nbody\n`,
      "utf8",
    );
    const { service } = makeService(home, root);

    const result = await service.rewriteFacts(global, [{ from: "use npm", to: "use pnpm" }]);
    expect(result).toEqual({ applied: 1, skipped: 0 });
    const next = readFileSync(global, "utf8");
    expect(next).toContain("- use pnpm");
    expect(next).not.toContain("- use npm");
    expect(next).toContain("- keep this");
    expect(next).toContain("# Notes");
    expect(next).toContain("## Other\nbody");
  });

  it("rewriteFacts counts unmatched rewrites in skipped", async () => {
    const home = tempDir("iflow-mem-home-");
    const root = tempDir("iflow-mem-ws-");
    const global = path.join(home, "AGENTS.md");
    writeFileSync(global, `${MEMORY_MARKER}\n- use npm\n`, "utf8");
    const { service } = makeService(home, root);

    const result = await service.rewriteFacts(global, [
      { from: "use npm", to: "use pnpm" },
      { from: "not present", to: "whatever" },
    ]);
    expect(result).toEqual({ applied: 1, skipped: 1 });
    expect(readFileSync(global, "utf8")).toContain("- use pnpm");
  });

  it("rewriteFacts throws a conflict when expectedHash is stale", async () => {
    const home = tempDir("iflow-mem-home-");
    const root = tempDir("iflow-mem-ws-");
    const global = path.join(home, "AGENTS.md");
    writeFileSync(global, `${MEMORY_MARKER}\n- use npm\n`, "utf8");
    const { service } = makeService(home, root);

    await expect(
      service.rewriteFacts(global, [{ from: "use npm", to: "use pnpm" }], "stale-hash"),
    ).rejects.toBeInstanceOf(MemoryConflictError);
    // The rejected write must not have touched the file.
    expect(readFileSync(global, "utf8")).toContain("- use npm");
  });

  it("archiveFacts moves a fact to Archived Memories without touching fenced code", async () => {
    const home = tempDir("iflow-mem-home-");
    const root = tempDir("iflow-mem-ws-");
    const global = path.join(home, "AGENTS.md");
    const fenced = "```\n- not a fact inside a fence\n```";
    writeFileSync(
      global,
      `# Notes\n\n${MEMORY_MARKER}\n- retire me\n- keep me\n\n${fenced}\n\n## Other\nbody\n`,
      "utf8",
    );
    const { service } = makeService(home, root);

    const result = await service.archiveFacts(global, ["retire me"]);
    expect(result).toEqual({ archived: 1 });
    const next = readFileSync(global, "utf8");
    // Removed from the live section, appended under the archived heading.
    expect(next).toContain("## Archived Memories");
    expect(next).toContain("- retire me");
    expect(next).toContain("- keep me");
    // Fenced code is preserved verbatim and its bullet is NOT archived.
    expect(next).toContain(fenced);
    expect(next.split("- not a fact inside a fence").length - 1).toBe(1);
    // The archived heading sits at the file end, after the Other section.
    expect(next.indexOf("## Archived Memories")).toBeGreaterThan(next.indexOf("## Other"));
  });

  it("restoreFromBackup restores prior content and backs up the current one", async () => {
    const home = tempDir("iflow-mem-home-");
    const root = tempDir("iflow-mem-ws-");
    const global = path.join(home, "AGENTS.md");
    const original = `${MEMORY_MARKER}\n- original fact\n`;
    writeFileSync(global, original, "utf8");
    const backup = await createBackup(home, global, original, new Date("2026-11-01T00:00:00.000Z"));
    expect(backup.backupPath).not.toBeNull();

    // Simulate a later edit that clobbered the fact.
    writeFileSync(global, `${MEMORY_MARKER}\n- changed fact\n`, "utf8");
    const { service } = makeService(home, root);

    const result = await service.restoreFromBackup(backup.backupPath!, global);
    expect(result.ok).toBe(true);
    expect(readFileSync(global, "utf8")).toBe(original);
  });
});
