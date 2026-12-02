import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import type * as vscodeTypes from "vscode";
import { ChatPanel } from "../src/panel/panel.js";
import type { PanelServices } from "../src/panel/panel.js";
import { resetWorkspaceFoldersStub, setConfigOverrides, setWorkspaceFolders } from "./vscode-stub.js";
import { rmTempDir } from "./rm-temp-dir.js";

const here = path.dirname(fileURLToPath(import.meta.url));

/** /init 宿主侧并行索引生成的注入式替身：阻止真实写盘，记录调用参数。 */
const initIndexMock = vi.hoisted(() => ({
  runIndexGeneration: vi.fn(),
  createVscodeIndexFs: vi.fn(() => ({})),
  createDirectCompletion: vi.fn(() => async () => ({ text: "", reason: "complete" })),
  applyIndexPointers: vi.fn(),
}));

vi.mock("../src/memory/init-index.js", () => ({
  runIndexGeneration: initIndexMock.runIndexGeneration,
  createVscodeIndexFs: initIndexMock.createVscodeIndexFs,
  createDirectCompletion: initIndexMock.createDirectCompletion,
  applyIndexPointers: initIndexMock.applyIndexPointers,
}));

const INDEX_RESULT = {
  mode: "full",
  written: [] as string[],
  removed: [] as string[],
  files: [] as string[],
  degraded: false,
  degradationReason: null,
  tokens: 0,
  budget: { kind: "indexOutput", limit: 20_000, estimate: 0, withinBudget: true },
  calls: 0,
  injectedMemoryFiles: [] as string[],
  skippedInjectionFiles: [] as string[],
  errors: [] as string[],
};

function makeContext(storageDir: string): vscodeTypes.ExtensionContext {
  const store = new Map<string, unknown>();
  const state = {
    get: <T>(key: string, defaultValue?: T): T => (store.has(key) ? (store.get(key) as T) : (defaultValue as T)),
    update: () => Promise.resolve(),
    keys: () => [...store.keys()],
    delete: () => Promise.resolve(),
  };
  return {
    subscriptions: [],
    secrets: { get: () => Promise.resolve(undefined), store: () => Promise.resolve(), delete: () => Promise.resolve() },
    workspaceState: state,
    globalState: state,
    extensionUri: { fsPath: here },
    extensionPath: here,
    extensionMode: 3,
    logPath: here,
    storageUri: { fsPath: storageDir },
    globalStorageUri: { fsPath: storageDir },
    storagePath: storageDir,
    globalStoragePath: storageDir,
    asAbsolutePath: (p: string) => path.join(here, p),
  } as unknown as vscodeTypes.ExtensionContext;
}

function makeWatchers(): NonNullable<PanelServices["watchers"]> {
  const noop = () => ({ dispose: () => {} });
  return [
    { dispose: () => {}, onDidCreate: noop, onDidChange: noop, onDidDelete: noop },
    { dispose: () => {}, onDidCreate: noop, onDidChange: noop, onDidDelete: noop },
  ];
}

type PromptBlock = { type: string; text?: string };

type PanelInternals = {
  client: unknown;
  panelVisible: boolean;
  historySyncBusy: boolean;
  services: { workspaceRoot?: string };
  initIndexTask: Promise<void> | null;
  initIndexRunId: number;
  initIndexSkipped: boolean;
  initIndexProgressState: {
    active: boolean;
    canSkip: boolean;
    skipped: boolean;
    completed: number;
    total: number;
    status: "running" | "success" | "failed";
  };
  releaseInitIndexOnCliExit: () => void;
  initIndexSkipTimer: ReturnType<typeof setTimeout> | null;
  initIndexSkipResolver: (() => void) | null;
  serializingInitIndex: boolean;
  postToWebview: (msg: { type: string; [k: string]: unknown }) => void;
  ensureClient: () => Promise<unknown>;
  ensureSuperAgentForDispatch: () => Promise<unknown>;
  promptWithRetry: (client: unknown, sessionId: string, prompt: PromptBlock[]) => Promise<{ stopReason: string }>;
  persistActiveTranscript: () => Promise<void>;
  touchActiveSession: () => Promise<void>;
  runTurnFollowup: (sessionId: string, opts: unknown) => Promise<void>;
  maybeAutoCompressOnIdle: (sessionId: string) => Promise<boolean>;
  handleWebviewMessage: (msg: { type: string; [k: string]: unknown }) => Promise<void>;
  pendingDelegatedUserTurns: unknown[];
  pendingIndexInjectionRoot: string | null;
  log: { lines: { level: string; message: string }[] };
  store: {
    getState: () => {
      status: string;
      sessionId: string | null;
      compressing: boolean;
      replaying?: boolean;
      blocks: Array<{ kind: string; text?: string; system?: boolean; id?: string }>;
    };
    sessionStarted: (meta: { sessionId: string }) => void;
    userPrompt: (text: string) => number;
    promptCompleted: (stopReason: string, usage?: unknown) => void;
    sendToast: (...args: unknown[]) => number;
  };
};

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** Muted host status lines currently in the transcript (init-index progress). */
function systemNotes(p: PanelInternals): string[] {
  return p.store.getState().blocks
    .filter((b) => b.kind === "text" && b.system)
    .map((b) => b.text ?? "");
}

type FakeBatch = {
  index: number;
  total: number;
  files: string[];
  status: "ok" | "partial" | "failed" | "budget" | "skipped";
  durationMs: number;
  message: string;
};

/** Make the mocked index service emit N fast batches via deps.onBatch.
 * `order` can be an arbitrary completion order to simulate concurrency. */
function emittingIndex(batches: number, total: number, order?: number[]): void {
  const seq = order ?? Array.from({ length: batches }, (_, i) => i + 1);
  initIndexMock.runIndexGeneration.mockImplementationOnce(
    async ({ deps }: { deps: { onBatch?: (p: FakeBatch) => void } }) => {
      for (const i of seq) {
        deps.onBatch?.({
          index: i, total, files: [`f${i}.ts`], status: "ok", durationMs: 1,
          message: `batch ${i}`,
        });
      }
      return {
        ...INDEX_RESULT,
        files: [
          ".iflow/index/root.md",
          ".iflow/index/modules/m1.md",
          ".iflow/index/modules/m2.md",
        ],
      };
    },
  );
}

function git(cwd: string, ...args: string[]): string {
  return execFileSync("git", args, {
    cwd,
    windowsHide: true,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

/** 造一个「AGENTS.md 已提交又被改脏」的真实 git 仓库，复现 index 注入被卡死的现场。 */
function makeDirtyMemoryRepo(): { dir: string; agents: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "iflow-init-dirty-"));
  git(dir, "init");
  git(dir, "config", "user.name", "test");
  git(dir, "config", "user.email", "test@example.com");
  git(dir, "config", "core.autocrlf", "false");
  const agents = path.join(dir, "AGENTS.md");
  fs.writeFileSync(agents, "# 项目记忆\n\n## 约定\n\n- keep me\n", "utf8");
  git(dir, "add", "AGENTS.md");
  git(dir, "commit", "-m", "init");
  fs.appendFileSync(agents, "- user dirty edit\n", "utf8");
  return { dir, agents };
}

/** applyIndexPointers 只需要这些 fs 原语；用 node:fs 走真实文件，断言托管块落盘。 */
function nodeIndexFs() {
  return {
    async listFiles() { return []; },
    async readFile(absPath: string) {
      return fs.existsSync(absPath) ? fs.readFileSync(absPath, "utf8") : null;
    },
    async writeRaw(absPath: string, content: string) {
      fs.mkdirSync(path.dirname(absPath), { recursive: true });
      fs.writeFileSync(absPath, content, "utf8");
    },
    async rename(from: string, to: string) { fs.renameSync(from, to); },
    async remove(absPath: string) { fs.rmSync(absPath, { force: true }); },
    async createDirectory(dir: string) { fs.mkdirSync(dir, { recursive: true }); },
  };
}

/**
 * 路由原则：slash 命令先交主会话，由主会话规划并委派具体操作到子会话。
 * 宿主不得把 `/init` 劫持成预置任务的子会话；宿主侧索引生成只是并行的内部服务，
 * 不得阻塞或代替主会话规划。这里同时守住 /compress 与通用 slash 的既有归属。
 */
describe("/init 交主会话 · 宿主先串行生成索引再放行", () => {
  let panel: ChatPanel;
  let p: PanelInternals;
  let storageDir: string;
  let calls: PromptBlock[][];
  let toasts: { level: string; message: string }[];
  let posted: { type: string; [k: string]: unknown }[];
  let spawn: ReturnType<typeof vi.fn>;
  let ensureDispatch: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    setConfigOverrides({
      checkpoints: false,
      autoTitle: false,
      autoMemoryCapture: false,
      nextStepSuggestions: false,
      "initIndex.enabled": true,
      "initIndex.tokenBudget": 20000,
    });
    initIndexMock.runIndexGeneration.mockReset();
    initIndexMock.runIndexGeneration.mockResolvedValue({ ...INDEX_RESULT });
    initIndexMock.applyIndexPointers.mockReset();
    initIndexMock.applyIndexPointers.mockResolvedValue([]);
    initIndexMock.createVscodeIndexFs.mockClear();
    initIndexMock.createDirectCompletion.mockClear();
    storageDir = fs.mkdtempSync(path.join(os.tmpdir(), "iflow-init-route-"));
    panel = new ChatPanel(makeContext(storageDir), { workspaceRoot: here, watchers: makeWatchers() });
    p = panel as unknown as PanelInternals;
    calls = [];
    toasts = [];
    posted = [];
    const fakeClient = { dispose: () => {} };
    p.client = fakeClient;
    p.ensureClient = async () => fakeClient;
    p.persistActiveTranscript = async () => {};
    p.touchActiveSession = async () => {};
    p.runTurnFollowup = async () => {};
    p.maybeAutoCompressOnIdle = async () => false;
    p.promptWithRetry = vi.fn(async (_c: unknown, _s: string, prompt: PromptBlock[]) => {
      calls.push(prompt);
      return { stopReason: "end_turn" };
    }) as unknown as PanelInternals["promptWithRetry"];
    spawn = vi.fn();
    ensureDispatch = vi.fn(async () => ({ spawn }));
    p.ensureSuperAgentForDispatch = ensureDispatch as unknown as PanelInternals["ensureSuperAgentForDispatch"];
    vi.spyOn(p, "postToWebview").mockImplementation(((m: { type: string; [k: string]: unknown }) => {
      posted.push(m);
    }) as unknown as PanelInternals["postToWebview"]);
    vi.spyOn(p.store, "sendToast").mockImplementation(((level: string, message: string) => {
      toasts.push({ level, message });
      return 0;
    }) as unknown as PanelInternals["store"]["sendToast"]);
    p.store.sessionStarted({ sessionId: "init-session" });
    p.store.getState().status = "idle";
    p.panelVisible = true;
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    resetWorkspaceFoldersStub();
    await panel.dispose();
    await rmTempDir(storageDir);
  });

  it("CLI 进程退出：投影 failed 终态解除 webview 防呆锁，不依赖任何时长兜底", async () => {
    p.initIndexProgressState = {
      active: true, canSkip: true, skipped: false, completed: 1, total: 4, status: "running",
    };
    p.serializingInitIndex = true;
    const runId = p.initIndexRunId;

    p.releaseInitIndexOnCliExit();

    const terminal = posted.filter(
      (m) => m.type === "initIndexProgress" && m.active === false && m.status === "failed",
    );
    expect(terminal).toHaveLength(1);
    expect(terminal[0]!.skipped).toBe(false);
    expect(p.serializingInitIndex).toBe(false);
    expect(p.initIndexSkipTimer).toBeNull();
    // 代际自增使在途的旧轮收尾成为 no-op，不会晚到把失败态改回 success。
    expect(p.initIndexRunId).toBe(runId + 1);
  });

  it("① idle 发 /init：原文交主会话 prompt[0]，不 spawn，宿主串行刷新索引后再放行", async () => {
    await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
    await flush();

    expect(calls).toHaveLength(1);
    expect(calls[0]![0]).toEqual({ type: "text", text: "/init" });
    // 宿主不得劫持成预置任务的子会话。
    expect(ensureDispatch).not.toHaveBeenCalled();
    expect(spawn).not.toHaveBeenCalled();
    expect(p.pendingDelegatedUserTurns).toHaveLength(0);
    // 宿主内部索引服务照常触发（串行 await 完成后才放行）。
    expect(initIndexMock.runIndexGeneration).toHaveBeenCalledTimes(1);
  });

  it("② /init 带参数：原文（含参数）交主会话，索引照常刷新", async () => {
    await p.handleWebviewMessage({ type: "sendPrompt", text: "  /init project overview  " });
    await flush();

    expect(calls).toHaveLength(1);
    expect(calls[0]![0]).toEqual({ type: "text", text: "/init project overview" });
    expect(spawn).not.toHaveBeenCalled();
    expect(initIndexMock.runIndexGeneration).toHaveBeenCalledTimes(1);
  });

  it("③ streaming 发 /init：按通用 slash 策略拒绝，不 spawn、不刷新索引", async () => {
    p.store.getState().status = "streaming";

    await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });

    expect(calls).toHaveLength(0);
    expect(ensureDispatch).not.toHaveBeenCalled();
    expect(spawn).not.toHaveBeenCalled();
    expect(initIndexMock.runIndexGeneration).not.toHaveBeenCalled();
    expect(toasts.map((t) => t.message)).toEqual([
      "主会话正在生成，命令请本轮结束后重发",
    ]);
  });

  it("④ 回放/历史同步中的 /init 不触发索引刷新，也不 spawn", async () => {
    p.store.getState().replaying = true;
    p.historySyncBusy = true;

    await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
    await flush();

    expect(ensureDispatch).not.toHaveBeenCalled();
    expect(spawn).not.toHaveBeenCalled();
    expect(initIndexMock.runIndexGeneration).not.toHaveBeenCalled();
  });

  it("⑤ 回归：/compress 在 idle 仍进主会话 prompt[0]，streaming 仍不 spawn", async () => {
    await p.handleWebviewMessage({ type: "sendPrompt", text: "/compress" });
    await flush();
    expect(calls).toHaveLength(1);
    expect(calls[0]![0]).toEqual({ type: "text", text: "/compress" });
    expect(spawn).not.toHaveBeenCalled();

    calls.length = 0;
    p.store.getState().status = "streaming";
    await p.handleWebviewMessage({ type: "sendPrompt", text: "/compress" });
    expect(spawn).not.toHaveBeenCalled();
    expect(calls).toHaveLength(0);
    expect(toasts.map((t) => t.message)).toEqual(["主会话正在生成，等本轮结束后再压缩"]);
  });

  it("⑥ 回归：/usr/bin/node 等路径式 slash 不被误判为 /init", async () => {
    p.store.getState().status = "streaming";
    await p.handleWebviewMessage({ type: "sendPrompt", text: "/usr/bin/node" });

    expect(ensureDispatch).not.toHaveBeenCalled();
    expect(spawn).not.toHaveBeenCalled();
    expect(initIndexMock.runIndexGeneration).not.toHaveBeenCalled();
    expect(calls).toHaveLength(0);
    expect(toasts.map((t) => t.message)).toEqual(["主会话正在生成，命令请本轮结束后重发"]);
  });

  it("⑦ /initialize 等非 /init 命令不触发索引刷新，也不 spawn", async () => {
    await p.handleWebviewMessage({ type: "sendPrompt", text: "/initialize" });
    await flush();

    expect(spawn).not.toHaveBeenCalled();
    expect(initIndexMock.runIndexGeneration).not.toHaveBeenCalled();
    expect(calls).toHaveLength(1);
  });

  it("⑧ initIndex.enabled=false 时不生成索引，但 /init 仍交主会话且明确提示", async () => {
    // setConfigOverrides is clear-then-assign: restate checkpoints:false so
    // this case does not spawn a real shadow-git child that holds index.lock.
    setConfigOverrides({
      checkpoints: false,
      "initIndex.enabled": false,
      "initIndex.tokenBudget": 20000,
    });

    await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
    await flush();

    expect(initIndexMock.runIndexGeneration).not.toHaveBeenCalled();
    expect(spawn).not.toHaveBeenCalled();
    expect(calls).toHaveLength(1);
    expect(calls[0]![0]).toEqual({ type: "text", text: "/init" });
    expect(toasts.some((t) => t.message.includes("initIndex.enabled"))).toBe(true);
  });

  it("⑨ 索引服务抛错不影响主会话回合，但必须 toast 携带真实错误", async () => {
    initIndexMock.runIndexGeneration.mockRejectedValueOnce(new Error("index boom"));

    await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
    await flush();

    expect(initIndexMock.runIndexGeneration).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(1);
    expect(spawn).not.toHaveBeenCalled();
    expect(toasts.some((t) => t.level === "error" && t.message.includes("index boom"))).toBe(true);
  });

  it("⑩ 无超时：索引未完成前不放行，完成后才放行（不注入任何超时字段）", async () => {
    // 直接驱动索引 Promise 完成；无超时兜底，Promise 挂起时 /init 永不放行。
    let release!: (value: typeof INDEX_RESULT) => void;
    initIndexMock.runIndexGeneration.mockImplementationOnce(
      () => new Promise((resolve) => { release = resolve as typeof release; }),
    );

    const sending = p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
    await flush();

    expect(initIndexMock.runIndexGeneration).toHaveBeenCalledTimes(1);
    // 索引尚未完成：主会话回合还没有放行。
    expect(calls).toHaveLength(0);

    release({ ...INDEX_RESULT });
    await sending;

    expect(calls).toHaveLength(1);
    expect(calls[0]![0]).toEqual({ type: "text", text: "/init" });
    expect(p.initIndexTask).toBeNull();
  });

  it("⑪ tokenBudget 从设置传入索引服务的 indexOutputBudget", async () => {
    setConfigOverrides({
      checkpoints: false,
      "initIndex.enabled": true,
      "initIndex.tokenBudget": 45678,
    });

    await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
    await flush();

    expect(initIndexMock.runIndexGeneration).toHaveBeenCalledTimes(1);
    const input = initIndexMock.runIndexGeneration.mock.calls[0]![0] as {
      options?: { indexOutputBudget?: number };
    };
    expect(input.options?.indexOutputBudget).toBe(45678);
  });

  it("⑫ 系统提示写明 /init 先规划再委派、任务书基于证据且禁止编造、宿主先串行生成索引再放行", () => {
    const systemPrompt = fs.readFileSync(
      path.join(here, "..", "prompts", "system-prompt.md"),
      "utf8",
    );
    expect(systemPrompt).toContain("### `/init` — plan first, then delegate the concrete work");
    expect(systemPrompt).toContain("Explain the plan to the user first");
    expect(systemPrompt).toContain("self-contained task brief");
    expect(systemPrompt).toContain("Never invent file paths, commands or facts");
    expect(systemPrompt).toContain("Do not pretend to complete");
    expect(systemPrompt).toContain(
      "The host generates `.iflow/index/` first and releases your `/init` turn only after generation finishes",
    );
    expect(systemPrompt).toContain("you can rely on `.iflow/index/root.md` already being ready");
    expect(systemPrompt).not.toContain("The host refreshes `.iflow/index/` in parallel");
    expect(systemPrompt).toContain("Analyze this repository and create or update `AGENTS.md`");
    // 记忆落点契约：AGENTS.md 只写项目事实，memories.md 由记忆系统独占。
    expect(systemPrompt).toContain("`AGENTS.md` holds project facts only");
    expect(systemPrompt).toContain(
      "never create, modify or delete `~/.iflow/memories.md` or `.iflow/memories.md`",
    );
    expect(systemPrompt).toContain(
      "Do not create, modify or delete `~/.iflow/memories.md` or `.iflow/memories.md`",
    );
    // 旧的「宿主拦截 /init 直接派发子会话」说法必须消失。
    expect(systemPrompt).not.toContain("the **host intercepts it before the CLI and delegates it directly to a child session**");
  });

  it("⑬ 真实宿主构造（services.workspaceRoot 为空）仍按 VSCode 工作区根触发索引", async () => {
    // 复现真实缺陷：extension.ts 用 new ChatPanel(context)，不带 services 钩子，
    // 旧实现在 `if (!workspaceRoot) return` 处静默跳过，导致一个文件都不生成。
    p.services.workspaceRoot = undefined;
    setWorkspaceFolders([{ uri: { fsPath: here } }]);

    await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
    await flush();

    expect(initIndexMock.runIndexGeneration).toHaveBeenCalledTimes(1);
    const input = initIndexMock.runIndexGeneration.mock.calls[0]![0] as { workspaceRoot?: string };
    expect(input.workspaceRoot).toBeTruthy();
    expect(calls).toHaveLength(1);
    expect(calls[0]![0]).toEqual({ type: "text", text: "/init" });
  });

  it("⑭ 凭据解析抛错不得吞掉索引生成（静态索引先落盘）", async () => {
    vi.spyOn(
      p as unknown as { resolveWorkspaceHandshakeCreds: () => Promise<unknown> },
      "resolveWorkspaceHandshakeCreds",
    ).mockRejectedValueOnce(new Error("creds boom"));

    await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
    await flush();

    expect(initIndexMock.runIndexGeneration).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(1);
    // 凭据异常降级为「无模型」，不应作为索引失败 toast 暴露给用户。
    expect(toasts.some((t) => t.level === "error" && t.message.includes("creds boom"))).toBe(false);
  });

  it("⑮ 没有任何工作区根目录时 toast 明确提示，不静默跳过", async () => {
    p.services.workspaceRoot = undefined;
    (p as unknown as { sessionCwd: string | null }).sessionCwd = null;
    setWorkspaceFolders(undefined);

    await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
    await flush();

    expect(initIndexMock.runIndexGeneration).not.toHaveBeenCalled();
    expect(toasts.some((t) => t.message.includes("工作区根目录"))).toBe(true);
    expect(calls).toHaveLength(1);
  });

  it("⑯ 无记忆文件时：不打「跳过待补注入」误报日志，也不登记待补注入", async () => {
    initIndexMock.runIndexGeneration.mockResolvedValueOnce({
      ...INDEX_RESULT,
      injectedMemoryFiles: [],
      skippedInjectionFiles: [],
    });

    await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
    await flush();

    expect(initIndexMock.runIndexGeneration).toHaveBeenCalledTimes(1);
    expect(p.log.lines.map((l) => l.message).some((m) => m.includes("单写入方门控跳过"))).toBe(false);
    expect(p.pendingIndexInjectionRoot).toBeNull();
  });

  it("⑰ 有真实文件被门控挡住时：日志准确且登记待补注入", async () => {
    initIndexMock.runIndexGeneration.mockResolvedValueOnce({
      ...INDEX_RESULT,
      injectedMemoryFiles: [],
      skippedInjectionFiles: ["AGENTS.md"],
    });

    await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
    await flush();

    expect(p.log.lines.map((l) => l.message)).toContain(
      "项目索引：1 个记忆文件因单写入方门控跳过，待工作区安静后补注入",
    );
    expect(p.pendingIndexInjectionRoot).toBe(here);
  });

  it("⑱ 回归：AGENTS.md 脏时 canInjectPointer 不再拒绝，super 锁仍生效", async () => {
    const { dir, agents } = makeDirtyMemoryRepo();
    try {
      // 前置条件必须真的脏：inspectWorkingTree 的 dirty 判定依赖 git diff HEAD。
      expect(git(dir, "diff", "--name-only", "HEAD")).toContain("AGENTS.md");
      p.services.workspaceRoot = dir;

      await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
      await flush();

      expect(initIndexMock.runIndexGeneration).toHaveBeenCalledTimes(1);
      const input = initIndexMock.runIndexGeneration.mock.calls[0]![0] as {
        deps: { canInjectPointer: (abs: string) => boolean | Promise<boolean> };
      };
      // 旧实现在这里因 AGENTS.md 脏而返回 false，导致指针永不写入。
      expect(await input.deps.canInjectPointer(agents)).toBe(true);
      // 删除 dirty 门控不得拆掉真正的单写入方保护：super 锁仍拒绝。
      vi.spyOn(
        (p as unknown as { superHost: { hasSuperWork: () => boolean } }).superHost,
        "hasSuperWork",
      ).mockReturnValue(true);
      expect(await input.deps.canInjectPointer(agents)).toBe(false);
    } finally {
      await rmTempDir(dir);
    }
  });

  it("⑲ 回归：flush 补注入不再因 AGENTS.md 脏而跳过，托管块落盘且幂等", async () => {
    const { dir, agents } = makeDirtyMemoryRepo();
    try {
      expect(git(dir, "diff", "--name-only", "HEAD")).toContain("AGENTS.md");
      // 让补注入走真实写块原语，只有 fs 适配器用 node:fs 替身。
      const actual = await vi.importActual<typeof import("../src/memory/init-index.js")>(
        "../src/memory/init-index.js",
      );
      initIndexMock.createVscodeIndexFs.mockReturnValue(nodeIndexFs() as never);
      initIndexMock.applyIndexPointers.mockImplementation(actual.applyIndexPointers);
      vi.spyOn(
        p as unknown as { discoverIndexMemoryFiles: (root: string) => Promise<string[]> },
        "discoverIndexMemoryFiles",
      ).mockResolvedValue([agents]);
      p.pendingIndexInjectionRoot = dir;

      await (p as unknown as { flushPendingIndexInjections: () => Promise<void> })
        .flushPendingIndexInjections();

      // 脏文件没有被过滤：它仍被交给托管块写入函数。
      expect(initIndexMock.applyIndexPointers).toHaveBeenCalledWith(
        dir,
        [agents],
        expect.anything(),
        true,
        "AGENTS.md",
      );
      const injected = fs.readFileSync(agents, "utf8");
      expect(injected).toContain("<!-- iflow-harness:init-index:start -->");
      expect(injected).toContain("@.iflow/index/root.md");
      expect(injected).toContain("- keep me");
      expect(injected).toContain("- user dirty edit");
      expect(p.pendingIndexInjectionRoot).toBeNull();

      // 二次补注入幂等：块保持唯一，用户内容不丢。
      p.pendingIndexInjectionRoot = dir;
      await (p as unknown as { flushPendingIndexInjections: () => Promise<void> })
        .flushPendingIndexInjections();
            const again = fs.readFileSync(agents, "utf8");
            expect(again).toBe(injected);
            expect(again.match(/<!-- iflow-harness:init-index:start -->/g)).toHaveLength(1);
          } finally {
            await rmTempDir(dir);
          }
        });
      
        it("⑳ 顺序断言：索引完成早于 /init 放行给主会话", async () => {
          const order: string[] = [];
          let release!: (value: typeof INDEX_RESULT) => void;
          initIndexMock.runIndexGeneration.mockImplementationOnce(() => {
            order.push("index:start");
            return new Promise((resolve) => {
              release = resolve as typeof release;
            });
          });
          (p.promptWithRetry as unknown as ReturnType<typeof vi.fn>).mockImplementationOnce(
            async (_c: unknown, _s: string, prompt: PromptBlock[]) => {
              order.push(`prompt:${prompt[0]?.text}`);
              return { stopReason: "end_turn" };
            },
          );
      
          const sending = p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
          await flush();
          // 索引仍在跑：命令尚未放行。
          expect(initIndexMock.runIndexGeneration).toHaveBeenCalledTimes(1);
          expect(order).toEqual(["index:start"]);
          expect(calls).toHaveLength(0);
      
          release({ ...INDEX_RESULT, files: [".iflow/index/root.md"] });
          await sending;
              // 索引完成后才进主会话。
              expect(order).toEqual(["index:start", "prompt:/init"]);
              expect(p.initIndexTask).toBeNull();        });
      
        it("㉑ 每批只推进单调 completed，不再往对话流刷逐批文本行，收尾消息含模块数", async () => {
          emittingIndex(3, 3);

          await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
          await flush();

          const progress = posted.filter((m) => m.type === "initIndexProgress" && m.status === "running");
          expect(progress.map((m) => m.completed)).toEqual([0, 1, 2, 3]);
          expect(progress.map((m) => m.total)).toEqual([0, 3, 3, 3]);
          const notes = systemNotes(p);
          expect(notes[0]).toBe("正在生成项目索引…");
          expect(notes.some((t) => t.includes("batch "))).toBe(false);
          expect(notes.some((t) => t.includes("项目索引进度"))).toBe(false);
          expect(notes.some((t) => t.includes("项目索引完成") && t.includes("2 个模块"))).toBe(true);
        });

        it("㉒ 乱序完成（3→1→2→5→4）：completed 单调递增不倒退，总数固定，UI 不刷屏", async () => {
          emittingIndex(5, 5, [3, 1, 2, 5, 4]);

          await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
          await flush();

          const progress = posted.filter(
            (m) => m.type === "initIndexProgress" && m.status === "running" && Number(m.completed) > 0,
          );
          // 上报已完成数量而非刚完成批次的序号；乱序完成也必须 1,2,3,4,5。
          expect(progress.map((m) => m.completed)).toEqual([1, 2, 3, 4, 5]);
          expect(progress.every((m) => m.total === 5)).toBe(true);
          expect(progress.at(-1)?.active).toBe(true);
          // 结束时补一条 success 终态，completed 停在总数上。
          const done = posted.filter((m) => m.type === "initIndexProgress" && m.status === "success");
          expect(done).toHaveLength(1);
          expect(done[0]!.completed).toBe(5);
          expect(done[0]!.active).toBe(false);
          expect(systemNotes(p).some((t) => t.includes("batch ") || t.includes("项目索引进度"))).toBe(false);
          expect(systemNotes(p).some((t) => t.includes("项目索引完成"))).toBe(true);
        });

        it("㉒a 上游回调次数超过 total：completed 硬钳制为 total，UI 不显示 3/2", async () => {
          emittingIndex(3, 2); // 模拟上游多报：3 次回调，但 total 只有 2

          await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
          await flush();

          const progress = posted.filter((m) => m.type === "initIndexProgress" && m.status === "running");
          expect(progress.map((m) => m.completed)).toEqual([0, 1, 2, 2]);
          expect(progress.map((m) => m.total)).toEqual([0, 2, 2, 2]);
          // 宿主快照本身也不得越界。
          expect(p.initIndexProgressState.completed).toBe(2);
          expect(p.initIndexProgressState.total).toBe(2);
          const done = posted.filter((m) => m.type === "initIndexProgress" && m.status === "success");
          expect(done).toHaveLength(1);
          expect(done[0]!.completed).toBe(2);
          expect(posted.some((m) => m.type === "initIndexProgress" && Number(m.completed) > Number(m.total))).toBe(false);
          expect(systemNotes(p).some((t) => t.includes("3/2"))).toBe(false);
        });

        it("㉒b onBatch 收到 total=0 的进度：completed 钳制为 0，不抛异常", async () => {
          emittingIndex(2, 0); // 脏数据：total=0 却来了 2 次回调

          await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
          await flush();

          const progress = posted.filter((m) => m.type === "initIndexProgress" && m.status === "running");
          expect(progress.map((m) => m.completed)).toEqual([0, 0, 0]);
          expect(progress.every((m) => m.total === 0)).toBe(true);
          expect(p.initIndexProgressState.completed).toBe(0);
          expect(posted.some((m) => m.type === "initIndexProgress" && m.status === "failed")).toBe(false);
        });
      
        it("㉓ 0 字节 AGENTS.md 登记 deferred；写入真实内容后幂等注入且块唯一", async () => {
          const dir = fs.mkdtempSync(path.join(os.tmpdir(), "iflow-init-empty-"));
          const agents = path.join(dir, "AGENTS.md");
          fs.writeFileSync(agents, "", "utf8");
          try {
            p.services.workspaceRoot = dir;
            initIndexMock.runIndexGeneration.mockResolvedValueOnce({
              ...INDEX_RESULT,
              skippedInjectionFiles: ["AGENTS.md"],
            });
            initIndexMock.createVscodeIndexFs.mockReturnValue(nodeIndexFs() as never);
            const actual = await vi.importActual<typeof import("../src/memory/init-index.js")>(
              "../src/memory/init-index.js",
            );
            initIndexMock.applyIndexPointers.mockImplementation(actual.applyIndexPointers);
            vi.spyOn(
              p as unknown as { discoverIndexMemoryFiles: (root: string) => Promise<string[]> },
              "discoverIndexMemoryFiles",
            ).mockResolvedValue([agents]);
      
            await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
            await flush();
            expect(p.pendingIndexInjectionRoot).toBe(dir);
            expect(fs.readFileSync(agents, "utf8")).toBe("");
      
            const flushPending = () =>
              (p as unknown as { flushPendingIndexInjections: () => Promise<void> })
                .flushPendingIndexInjections();
      
            // 仍为 0 字节：保留 pending，不误清。
            await flushPending();
            expect(p.pendingIndexInjectionRoot).toBe(dir);
            expect(fs.readFileSync(agents, "utf8")).toBe("");
      
            // 子会话写入真实内容后，安静点注入且幂等。
            fs.writeFileSync(agents, "# 项目记忆\n\n- keep me\n", "utf8");
            await flushPending();
            const once = fs.readFileSync(agents, "utf8");
            expect(once).toContain("<!-- iflow-harness:init-index:start -->");
            expect(once).toContain("@.iflow/index/root.md");
            expect(once).toContain("- keep me");
            expect(p.pendingIndexInjectionRoot).toBeNull();
      
            p.pendingIndexInjectionRoot = dir;
            await flushPending();
            const again = fs.readFileSync(agents, "utf8");
            expect(again).toBe(once);
            expect(again.match(/<!-- iflow-harness:init-index:start -->/g)).toHaveLength(1);
          } finally {
            await rmTempDir(dir);
          }
        });
      
        it("㉔ 索引失败：/init 仍放行且对话流收到失败状态行", async () => {
          initIndexMock.runIndexGeneration.mockRejectedValueOnce(new Error("index boom"));
      
          await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
          await flush();
      
          expect(calls).toHaveLength(1);
          expect(calls[0]![0]).toEqual({ type: "text", text: "/init" });
          expect(systemNotes(p).some((t) => t.includes("index boom"))).toBe(true);
          expect(toasts.some((t) => t.level === "error" && t.message.includes("index boom"))).toBe(true);
          const failedProgress = posted.filter((m) => m.type === "initIndexProgress" && m.status === "failed");
          expect(failedProgress).toHaveLength(1);
          expect(failedProgress[0]!.active).toBe(true);
          expect(failedProgress[0]!.canSkip).toBe(false);
        });

        // ── 索引进度「暂时跳过」按钮：30s 阈值 / 手动放行 / 后台继续跑完 ──
        it("㉕ 30s 阈值：未满不展示跳过按钮，满 30s 后才可跳过（fake timers）", async () => {
          vi.useFakeTimers();
          let release!: (value: typeof INDEX_RESULT) => void;
          initIndexMock.runIndexGeneration.mockImplementationOnce(
            () => new Promise((resolve) => { release = resolve as typeof release; }),
          );

          void p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
          await vi.advanceTimersByTimeAsync(0);

          expect(initIndexMock.runIndexGeneration).toHaveBeenCalledTimes(1);
          expect(calls).toHaveLength(0);
          expect(posted.filter((m) => m.type === "initIndexProgress")).toEqual([
            { type: "initIndexProgress", active: true, canSkip: false, skipped: false,
              completed: 0, total: 0, status: "running" },
          ]);

          await vi.advanceTimersByTimeAsync(29_999);
          expect(posted.filter((m) => m.type === "initIndexProgress")).toHaveLength(1);

          await vi.advanceTimersByTimeAsync(1);
          expect(posted.filter((m) => m.type === "initIndexProgress")).toContainEqual({
            type: "initIndexProgress", active: true, canSkip: true, skipped: false,
            completed: 0, total: 0, status: "running",
          });

          // 收尾：让索引完成，避免悬挂 promise / 定时器。
          release({ ...INDEX_RESULT });
          await vi.advanceTimersByTimeAsync(0);
          expect(posted.filter((m) => m.type === "initIndexProgress")).toContainEqual({
            type: "initIndexProgress", active: false, canSkip: false, skipped: false,
            completed: 0, total: 0, status: "success",
          });
          expect(p.initIndexTask).toBeNull();
        });

        it("㉖ 点击跳过：/init 立即放行，索引 promise 仍未 resolve", async () => {
          let release!: (value: typeof INDEX_RESULT) => void;
          let indexSettled = false;
          initIndexMock.runIndexGeneration.mockImplementationOnce(
            () => new Promise((resolve) => { release = resolve as typeof release; })
              .then((v) => { indexSettled = true; return v; }),
          );

          const sending = p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
          await flush();
          expect(initIndexMock.runIndexGeneration).toHaveBeenCalledTimes(1);
          expect(calls).toHaveLength(0);

          await p.handleWebviewMessage({ type: "initIndexSkip" });
          await sending;

          expect(calls).toHaveLength(1);
          expect(calls[0]![0]).toEqual({ type: "text", text: "/init" });
          expect(indexSettled).toBe(false);
          expect(p.initIndexTask).not.toBeNull();
          expect(posted.filter((m) => m.type === "initIndexProgress")).toContainEqual({
            type: "initIndexProgress", active: true, canSkip: false, skipped: true,
            completed: 0, total: 0, status: "running",
          });
          expect(systemNotes(p)).toContain("已跳过等待，索引将在后台继续完成");

          release({ ...INDEX_RESULT });
          await flush();
        });

        it("㉗ 跳过放行后索引完成：deferred 注入走 pending 路径、幂等且块唯一，推送后台完成状态行", async () => {
          const dir = fs.mkdtempSync(path.join(os.tmpdir(), "iflow-init-skip-"));
          const agents = path.join(dir, "AGENTS.md");
          fs.writeFileSync(agents, "# 项目记忆\n\n- keep me\n", "utf8");
          try {
            p.services.workspaceRoot = dir;
            let release!: (value: typeof INDEX_RESULT) => void;
            initIndexMock.runIndexGeneration.mockImplementationOnce(
              () => new Promise((resolve) => { release = resolve as typeof release; }),
            );
            initIndexMock.createVscodeIndexFs.mockReturnValue(nodeIndexFs() as never);
            const actual = await vi.importActual<typeof import("../src/memory/init-index.js")>(
              "../src/memory/init-index.js",
            );
            initIndexMock.applyIndexPointers.mockImplementation(actual.applyIndexPointers);
            vi.spyOn(
              p as unknown as { discoverIndexMemoryFiles: (root: string) => Promise<string[]> },
              "discoverIndexMemoryFiles",
            ).mockResolvedValue([agents]);

            const sending = p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
            await flush();
            expect(calls).toHaveLength(0);

            await p.handleWebviewMessage({ type: "initIndexSkip" });
            await sending;
            expect(calls).toHaveLength(1);
            expect(p.initIndexTask).not.toBeNull();

            release({
              ...INDEX_RESULT,
              files: [".iflow/index/root.md", ".iflow/index/modules/m1.md"],
              skippedInjectionFiles: ["AGENTS.md"],
            });
            await flush();
            await flush();

            // 跳过不取消索引：后台完成状态行照常推送，注入改走 pending 路径。
            expect(systemNotes(p).some((t) => t.includes("索引已在后台完成") && t.includes("1 个模块"))).toBe(true);
            expect(p.pendingIndexInjectionRoot).toBe(dir);
            expect(p.initIndexTask).toBeNull();

            const flushPending = () =>
              (p as unknown as { flushPendingIndexInjections: () => Promise<void> })
                .flushPendingIndexInjections();
            await flushPending();
            const once = fs.readFileSync(agents, "utf8");
            expect(once).toContain("<!-- iflow-harness:init-index:start -->");
            expect(once).toContain("@.iflow/index/root.md");
            expect(once).toContain("- keep me");
            expect(p.pendingIndexInjectionRoot).toBeNull();

            p.pendingIndexInjectionRoot = dir;
            await flushPending();
            const again = fs.readFileSync(agents, "utf8");
            expect(again).toBe(once);
            expect(again.match(/<!-- iflow-harness:init-index:start -->/g)).toHaveLength(1);
          } finally {
            await rmTempDir(dir);
          }
        });

        it("㉘ 30s 内完成：不展示按钮、无跳过路径、正常放行（fake timers）", async () => {
          vi.useFakeTimers();
          let release!: (value: typeof INDEX_RESULT) => void;
          initIndexMock.runIndexGeneration.mockImplementationOnce(
            () => new Promise((resolve) => { release = resolve as typeof release; }),
          );

          const sending = p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
          await vi.advanceTimersByTimeAsync(0);
          expect(calls).toHaveLength(0);

          // 远早于 30s 阈值就完成。
          release({ ...INDEX_RESULT });
          await sending;
          await vi.advanceTimersByTimeAsync(0);

          const progress = posted.filter((m) => m.type === "initIndexProgress");
          expect(progress.some((m) => m.canSkip === true)).toBe(false);
          expect(progress.some((m) => m.skipped === true)).toBe(false);
          expect(systemNotes(p).some((t) => t.includes("已跳过等待"))).toBe(false);
          expect(systemNotes(p).some((t) => t.includes("项目索引完成"))).toBe(true);
          expect(calls).toHaveLength(1);
          expect(p.initIndexTask).toBeNull();
        });

        it("㉙ 重复点击跳过不产生第二次放行 / 注入", async () => {
          let release!: (value: typeof INDEX_RESULT) => void;
          initIndexMock.runIndexGeneration.mockImplementationOnce(
            () => new Promise((resolve) => { release = resolve as typeof release; }),
          );

          const sending = p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
          await flush();
          await p.handleWebviewMessage({ type: "initIndexSkip" });
          await p.handleWebviewMessage({ type: "initIndexSkip" });
          await p.handleWebviewMessage({ type: "initIndexSkip" });
          await sending;

          expect(calls).toHaveLength(1);
          expect(posted.filter((m) => m.type === "initIndexProgress" && m.skipped === true)).toHaveLength(1);
          expect(systemNotes(p).filter((t) => t.includes("已跳过等待"))).toHaveLength(1);

          release({ ...INDEX_RESULT, skippedInjectionFiles: ["AGENTS.md"] });
          await flush();
          expect(p.pendingIndexInjectionRoot).toBe(here);
          expect(initIndexMock.applyIndexPointers).not.toHaveBeenCalled();
        });

        // ── 多轮 /init 重入：代际标识隔离旧任务的清理动作 ──
        it("㉚ A 轮在跑时发第二轮 /init：A 轮 finally 不清 B 轮定时器/状态，B 轮 30s 后按钮仍出现（fake timers）", async () => {
          vi.useFakeTimers();
          let releaseA!: (value: typeof INDEX_RESULT) => void;
          let releaseB!: (value: typeof INDEX_RESULT) => void;
          initIndexMock.runIndexGeneration
            .mockImplementationOnce(() => new Promise((resolve) => { releaseA = resolve as typeof releaseA; }))
            .mockImplementationOnce(() => new Promise((resolve) => { releaseB = resolve as typeof releaseB; }));

          const sendingA = p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
          await vi.advanceTimersByTimeAsync(0);
          expect(initIndexMock.runIndexGeneration).toHaveBeenCalledTimes(1);
          expect(p.initIndexRunId).toBe(1);
          expect(p.serializingInitIndex).toBe(true);
          expect(p.initIndexSkipTimer).not.toBeNull();

          // A 轮计时到 10s 时发第二轮 /init：B 轮应先清掉 A 的旧定时器再重新计时。
          await vi.advanceTimersByTimeAsync(10_000);
          const sendingB = p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
          await vi.advanceTimersByTimeAsync(0);
          expect(initIndexMock.runIndexGeneration).toHaveBeenCalledTimes(2);
          expect(p.initIndexRunId).toBe(2);
          expect(p.initIndexSkipped).toBe(false);
          expect(p.serializingInitIndex).toBe(true);
          expect(p.initIndexSkipTimer).not.toBeNull();
          // 旧定时器已被清掉：此时只有 B 轮的一个 30s 定时器在途。
          expect(vi.getTimerCount()).toBe(1);
          const timerAfterB = p.initIndexSkipTimer;

          // A 轮先完成（此时 B 是当代）：A 的 finally 不得清掉 B 的定时器/串行
          // 窗口/resolver，也不得推送 A 的过期完成行。
          releaseA({ ...INDEX_RESULT, files: [".iflow/index/modules/a.md"] });
          await vi.advanceTimersByTimeAsync(0);
          expect(p.initIndexSkipTimer).toBe(timerAfterB);
          expect(vi.getTimerCount()).toBe(1);
          expect(p.serializingInitIndex).toBe(true);
          expect(p.initIndexSkipResolver).not.toBeNull();
          expect(p.initIndexTask).not.toBeNull();
          expect(systemNotes(p).some((t) => t.includes("1 个模块"))).toBe(false);

          // B 轮自己的 30s 到点：按钮仍应出现（旧定时器没有留下幽灵触发）。
          await vi.advanceTimersByTimeAsync(30_000);
          expect(vi.getTimerCount()).toBe(0);
          expect(posted.filter((m) => m.type === "initIndexProgress" && m.canSkip === true)).toHaveLength(1);

          // 跳过只放行当前代（B）；A 早已在自身完成时放行。
          await p.handleWebviewMessage({ type: "initIndexSkip" });
          await sendingA;
          await sendingB;
          expect(calls).toHaveLength(2);
          expect(p.initIndexSkipped).toBe(true);
          expect(p.serializingInitIndex).toBe(false);

          releaseB({ ...INDEX_RESULT, files: [".iflow/index/modules/b.md"] });
          await vi.advanceTimersByTimeAsync(0);
          expect(p.initIndexTask).toBeNull();
          expect(p.initIndexSkipTimer).toBeNull();
          // 回合收尾可能留下非索引层的常规定时器；索引层不得再出现幽灵按钮。
          await vi.advanceTimersByTimeAsync(60_000);
          expect(posted.filter((m) => m.type === "initIndexProgress" && m.canSkip === true)).toHaveLength(1);
        });

        it("㉛ A 轮被跳过后重发 /init：B 轮重置 skipped 并重新计时，30s 后跳过按钮复现（fake timers）", async () => {
          vi.useFakeTimers();
          let releaseA!: (value: typeof INDEX_RESULT) => void;
          let releaseB!: (value: typeof INDEX_RESULT) => void;
          initIndexMock.runIndexGeneration
            .mockImplementationOnce(() => new Promise((resolve) => { releaseA = resolve as typeof releaseA; }))
            .mockImplementationOnce(() => new Promise((resolve) => { releaseB = resolve as typeof releaseB; }));

          const sendingA = p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
          await vi.advanceTimersByTimeAsync(0);

          // A 被跳过并放行，索引仍在后台跑。
          await p.handleWebviewMessage({ type: "initIndexSkip" });
          await sendingA;
          expect(p.initIndexSkipped).toBe(true);
          expect(calls).toHaveLength(1);
          expect(p.initIndexTask).not.toBeNull();

          // 再发 /init：新一轮重置 skipped、重新起 30s 计时。
          const sendingB = p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
          await vi.advanceTimersByTimeAsync(0);
          expect(p.initIndexRunId).toBe(2);
          expect(p.initIndexSkipped).toBe(false);
          expect(p.serializingInitIndex).toBe(true);
          expect(p.initIndexSkipTimer).not.toBeNull();
          expect(posted.filter((m) => m.type === "initIndexProgress").at(-1)).toEqual({
            type: "initIndexProgress", active: true, canSkip: false, skipped: false,
            completed: 0, total: 0, status: "running",
          });

          // A 轮后台完成不得影响 B 轮状态。
          releaseA({ ...INDEX_RESULT, files: [".iflow/index/modules/a.md"] });
          await vi.advanceTimersByTimeAsync(0);
          expect(p.initIndexSkipped).toBe(false);
          expect(p.serializingInitIndex).toBe(true);
          expect(p.initIndexSkipTimer).not.toBeNull();

          // B 轮满 30s 后按钮重新出现。
          await vi.advanceTimersByTimeAsync(29_999);
          expect(posted.filter((m) => m.type === "initIndexProgress" && m.canSkip === true)).toHaveLength(0);
          await vi.advanceTimersByTimeAsync(1);
          expect(posted.filter((m) => m.type === "initIndexProgress" && m.canSkip === true)).toHaveLength(1);

          await p.handleWebviewMessage({ type: "initIndexSkip" });
          await sendingB;
          expect(calls).toHaveLength(2);
          releaseB({ ...INDEX_RESULT, files: [".iflow/index/modules/b.md"] });
          await vi.advanceTimersByTimeAsync(0);
          expect(p.initIndexTask).toBeNull();
          expect(vi.getTimerCount()).toBe(0);
        });

        it("㉜ A/B 两轮先后完成：两条完成行各自模块数正确，托管块注入幂等且唯一", async () => {
          const dir = fs.mkdtempSync(path.join(os.tmpdir(), "iflow-init-reentry-"));
          const agents = path.join(dir, "AGENTS.md");
          fs.writeFileSync(agents, "# 项目记忆\n\n- keep me\n", "utf8");
          try {
            p.services.workspaceRoot = dir;
            initIndexMock.createVscodeIndexFs.mockReturnValue(nodeIndexFs() as never);
            const actual = await vi.importActual<typeof import("../src/memory/init-index.js")>(
              "../src/memory/init-index.js",
            );
            initIndexMock.applyIndexPointers.mockImplementation(actual.applyIndexPointers);
            vi.spyOn(
              p as unknown as { discoverIndexMemoryFiles: (root: string) => Promise<string[]> },
              "discoverIndexMemoryFiles",
            ).mockResolvedValue([agents]);

            // A 轮：2 个模块 + 需要延迟注入。
            initIndexMock.runIndexGeneration.mockImplementationOnce(async () => ({
              ...INDEX_RESULT,
              files: [".iflow/index/root.md", ".iflow/index/modules/a1.md", ".iflow/index/modules/a2.md"],
              skippedInjectionFiles: ["AGENTS.md"],
            }));
            await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
            await flush();

            // B 轮：1 个模块 + 同样的延迟注入。
            initIndexMock.runIndexGeneration.mockImplementationOnce(async () => ({
              ...INDEX_RESULT,
              files: [".iflow/index/root.md", ".iflow/index/modules/b1.md"],
              skippedInjectionFiles: ["AGENTS.md"],
            }));
            await p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
            await flush();

            expect(p.initIndexRunId).toBe(2);
            const completed = systemNotes(p).filter((t) => t.includes("项目索引完成"));
            expect(completed).toHaveLength(2);
            expect(completed[0]).toContain("2 个模块");
            expect(completed[1]).toContain("1 个模块");
            expect(p.initIndexTask).toBeNull();

            // 两轮各自登记了同一个 root 的延迟注入；flush 两次仍只有一个托管块。
            expect(p.pendingIndexInjectionRoot).toBe(dir);
            const flushPending = () =>
              (p as unknown as { flushPendingIndexInjections: () => Promise<void> })
                .flushPendingIndexInjections();
            await flushPending();
            const once = fs.readFileSync(agents, "utf8");
            expect(once).toContain("<!-- iflow-harness:init-index:start -->");
            expect(once).toContain("- keep me");
            p.pendingIndexInjectionRoot = dir;
            await flushPending();
            const again = fs.readFileSync(agents, "utf8");
            expect(again).toBe(once);
            expect(again.match(/<!-- iflow-harness:init-index:start -->/g)).toHaveLength(1);
          } finally {
            await rmTempDir(dir);
          }
        });

        it("㉝ dispose 时多轮在跑：所有定时器清空、无悬挂、无跳过按钮幽灵复现（fake timers）", async () => {
          vi.useFakeTimers();
          let releaseA!: (value: typeof INDEX_RESULT) => void;
          let releaseB!: (value: typeof INDEX_RESULT) => void;
          initIndexMock.runIndexGeneration
            .mockImplementationOnce(() => new Promise((resolve) => { releaseA = resolve as typeof releaseA; }))
            .mockImplementationOnce(() => new Promise((resolve) => { releaseB = resolve as typeof releaseB; }));

          const sendingA = p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
          await vi.advanceTimersByTimeAsync(0);
          const sendingB = p.handleWebviewMessage({ type: "sendPrompt", text: "/init" });
          await vi.advanceTimersByTimeAsync(0);
          expect(p.initIndexRunId).toBe(2);
          expect(p.initIndexSkipTimer).not.toBeNull();
          expect(vi.getTimerCount()).toBeGreaterThanOrEqual(1);

          await panel.dispose();
          expect(p.initIndexSkipTimer).toBeNull();
          expect(p.initIndexSkipResolver).toBeNull();
          expect(vi.getTimerCount()).toBe(0);

          // 再推进足够长时间，销毁后不应有任何 canSkip 状态复现。
          await vi.advanceTimersByTimeAsync(60_000);
          expect(posted.filter((m) => m.type === "initIndexProgress" && m.canSkip === true)).toHaveLength(0);

          // 让在途索引 promise 收尾，避免悬挂。
          releaseA({ ...INDEX_RESULT });
          releaseB({ ...INDEX_RESULT });
          await sendingA;
          await sendingB;
        });
      });
      