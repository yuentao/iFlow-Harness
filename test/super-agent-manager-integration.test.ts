import { describe, it, expect, afterAll, beforeAll, vi } from "vitest";

// 本文件跑真实 git（建仓 / worktree / 自动集成），在 CI runner 与全量并发下
// 单个用例可能跑十几秒。按文件放宽超时，不动全局 testTimeout。
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 });
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { removeTempDir } from "./helpers/temp-dir";
import {
  SuperAgentManager,
} from "../src/panel/super-agent.js";
import {
  setMergeBackupRootForTests,
  setSuperWorktreeRootForTests,
  superRepoKey,
} from "../src/panel/worktree.js";

import type { AcpClient, AcpClientCallbacks } from "../src/acp/client.js";
import type { ContentBlock, McpServer } from "../src/acp/protocol.js";
import {
  DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS,
  type SuperIntegrationMode,
  type SuperReport,
  type SuperSessionUi,
  type SuperTaskSpec,
} from "../shared/super-agent.js";
import type { Block } from "../shared/messages.js";

const roots: string[] = [];

/**
 * 测试专用 worktree 根：管理器 `spawn()` 经 `worktreePathFor` 建 worktree，
 * 不注入时会回退到真实的 `~/.iflow/super/worktrees/<repoKey>`（homedir 无界
 * 增长）。统一改到 mkdtemp 临时根，`afterAll` 恢复钩子并删除。
 */
const testWorktreeRoot = mkdtempSync(path.join(tmpdir(), "iflow-super-wt-root-"));
/** 同上：slash 回合任务的合并备份落点，也改到临时根。 */
const testBackupRoot = mkdtempSync(path.join(tmpdir(), "iflow-super-backup-root-"));

beforeAll(() => {
  setSuperWorktreeRootForTests((repo) => path.join(testWorktreeRoot, superRepoKey(repo)));
  setMergeBackupRootForTests(() => testBackupRoot);
});

function git(cwd: string, ...args: string[]): void {
  execFileSync("git", args, { cwd, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
}

/** 同上的读出版本（分支列表断言需要 stdout）。 */
function gitOut(cwd: string, ...args: string[]): string {
  return execFileSync("git", args, {
    cwd,
    windowsHide: true,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function makeRepo(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "iflow-super-"));
  roots.push(dir);
  git(dir, "init");
  git(dir, "config", "user.name", "test");
  git(dir, "config", "user.email", "test@example.com");
  git(dir, "config", "core.autocrlf", "false");
  writeFileSync(path.join(dir, "a.txt"), "one\n", "utf8");
  git(dir, "add", "-A");
  git(dir, "commit", "-m", "init");
  return dir;
}

type Plan =
  | "complete"
  | "commit"
  | "commit-a"
  | "commit-a-gated"
  | "edit"
  | "hang"
  | "hang-text"
  | "throw"
  | "throw-object"
  | "usage"
  /** 合并子会话：按任务书里的分支在主仓工作区执行 `git merge --no-ff`。 */
  | "merge"
  /** 合并子会话：什么都不做（用来验证宿主不谎报成功）。 */
  | "merge-noop"
  /**
   * `session/new` 挂起，直到测试放行 —— 用来在**准备阶段**中断子会话
   * （此时子会话还没拿到内核会话，也还没开始跑）。
   */
  | "gate-session"
  /**
   * 回合正常结束，但**进程回收挂起**直到测试放行 —— 用来观察「回合已结束、
   * 进程还活着」这段时间里并发额度是怎么算的。
   */
  | "commit-gated-dispose";

/** A stand-in for AcpClient — the manager only uses a small surface. */
class FakeClient {
  prompts: string[] = [];
  /** Full content blocks of each prompt (text + image) for attachment tests. */
  blocks: ContentBlock[][] = [];
  /** Mode ids pushed to the child session — the manager must send "yolo". */
  modes: string[] = [];
  /** 推给 `session/set_model` 的模型 id（断言超流体独立模型来源）。 */
  setModels: string[] = [];
  /** MCP 就绪等待测试用：mcpStatus 依次返回的 discoveryState（最后一个一直复用）。 */
  mcpStatusStates: string[] = ["completed"];
  /** 事件顺序记录（"mcpStatus" / "prompt"）：断言等待发生在首轮 prompt 之前。 */
  eventLog: string[] = [];
  disposed = false;
  cwd = "";
  allowedRoots: string[] = [];
  /** 传给 CLI 的 `--include-directories`（工作目录之外的额外可读写根）。 */
  includeDirectories: string[] = [];
  /** `session/new` 的请求参数（断言子会话不传主会话的 settings）。 */
  newSessionRequests: Array<Record<string, unknown> | undefined> = [];
  /** Resolver for the "commit-a-gated" plan: the test opens the gate explicitly. */
  releasePrompt: (() => void) | null = null;
  /** Resolver for the "gate-session" plan: releases the pending `session/new`. */
  releaseSession: (() => void) | null = null;
  /** Resolver for the "commit-gated-dispose" plan: releases the process teardown. */
  releaseDispose: (() => void) | null = null;
  private settle: ((value: { stopReason: string }) => void) | null = null;

  constructor(
    readonly callbacks: AcpClientCallbacks,
    private readonly plan: Plan,
  ) {}

  async mcpStatus(): Promise<{
    available: boolean;
    discoveryState?: string;
    servers: Record<string, unknown>;
  }> {
    this.eventLog.push("mcpStatus");
    const state =
      this.mcpStatusStates.length > 1 ? this.mcpStatusStates.shift() : this.mcpStatusStates[0];
    return { available: true, discoveryState: state, servers: {} };
  }

  async newSession(request?: Record<string, unknown>): Promise<{ sessionId: string }> {
    this.newSessionRequests.push(request);
    if (this.plan === "gate-session") {
      // 准备阶段挂起：测试可以在这个窗口里中断子会话。
      await new Promise<void>((resolve) => {
        this.releaseSession = resolve;
      });
    }
    return { sessionId: `sub-${this.prompts.length}-${Math.random().toString(36).slice(2, 8)}` };
  }

  async setMode(_sessionId: string, modeId: string): Promise<unknown> {
    this.modes.push(modeId);
    return {};
  }

  async setModel(_sessionId: string, modelId: string): Promise<unknown> {
    this.setModels.push(modelId);
    return {};
  }

  async prompt(request: {
    sessionId: string;
    prompt: ContentBlock[];
  }): Promise<{
    stopReason: string;
    usage?: { lastRequestInputTokens: number; completionTokens?: number; cachedReadTokens?: number };
  }> {
    this.eventLog.push("prompt");
    this.blocks.push(request.prompt);
    this.prompts.push(request.prompt.map((p) => (p.type === "text" ? p.text : "")).join("\n"));
    const emit = (sessionUpdate: "agent_message_chunk" | "agent_thought_chunk", text: string): void => {
      this.callbacks.onSessionUpdate?.({
        sessionId: "sub",
        update: { sessionUpdate, content: { type: "text", text } },
      } as never);
    };
    if (this.plan === "usage") {
      emit("agent_message_chunk", "正在检查配置文件");
      emit("agent_thought_chunk", "先读 settings");
      return {
        stopReason: "end_turn",
        usage: { lastRequestInputTokens: 1_234, completionTokens: 56, cachedReadTokens: 12 },
      };
    }
    if (this.plan === "hang-text") {
      emit("agent_message_chunk", "已经写了一部分");
      return new Promise((resolve) => {
        this.settle = resolve;
      });
    }
    if (this.plan === "edit" || this.plan === "gate-session") {
      // A child that edits its worktree but does NOT commit (the common case:
      // the system prompt forbids committing without an explicit request).
      writeFileSync(path.join(this.cwd, "partial.txt"), "half done\n", "utf8");
      return { stopReason: "end_turn" };
    }
    if (this.plan === "commit") {
      // A real child edits files INSIDE its worktree and commits them.
      writeFileSync(path.join(this.cwd, "child.txt"), "from child\n", "utf8");
      git(this.cwd, "add", "-A");
      git(this.cwd, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child work");
      return { stopReason: "end_turn" };
    }
    if (this.plan === "merge" || this.plan === "merge-noop") {
      // A merge child runs in the MAIN workspace (its cwd is the repo root)
      // and does what its task brief says: `git merge --no-ff <branch>`.
      const brief = request.prompt.map((p) => (p.type === "text" ? p.text : "")).join("\n");
      const match = /git merge --no-ff ([^\s`]+)/.exec(brief);
      const branch = match?.[1];
      if (this.plan === "merge" && branch) {
        git(this.cwd, "merge", "--no-ff", "--no-edit", branch);
      }
      return { stopReason: "end_turn" };
    }
    if (this.plan === "commit-a" || this.plan === "commit-a-gated") {
      // The child touches a file the user may also have edited locally —
      // this is the overlap case the integration step must defer on.
      writeFileSync(path.join(this.cwd, "a.txt"), "child side\n", "utf8");
      git(this.cwd, "add", "-A");
      git(this.cwd, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child edits a");
      if (this.plan === "commit-a-gated") {
        await new Promise<void>((resolve) => {
          this.releasePrompt = resolve;
        });
      }
      return { stopReason: "end_turn" };
    }
    if (this.plan === "complete" || this.plan === "commit-gated-dispose") {
      return { stopReason: "end_turn" };
    }
    if (this.plan === "throw") throw new Error("child exploded");
    if (this.plan === "throw-object") {
      // JSON-RPC rejections are plain objects (`{code, message, data}`), not
      // Errors — naively stringifying them renders "[object Object]".
      throw { code: -32603, message: "内核拒绝了这次请求", data: { detail: "boom" } };
    }
    return new Promise((resolve) => {
      this.settle = resolve;
    });
  }

  cancel(): void {
    this.settle?.({ stopReason: "cancelled" });
  }

  async dispose(): Promise<void> {
    this.disposed = true;
    // 进程回收挂起：回合已经结束，但「进程还活着」—— 用来观察并发额度。
    if (this.plan === "commit-gated-dispose") {
      await new Promise<void>((resolve) => {
        this.releaseDispose = resolve;
      });
    }
    // 真实 AcpClient 的 dispose 会 kill 进程，随后 child 的 exit 回调触发
    // onExit —— 管理层把它当作内核退出。这里照做，否则「先杀进程再落
    // cancelled」的顺序缺陷在测试里永远暴露不出来。
    this.callbacks.onExit?.(0, null);
  }
}

interface Harness {
  manager: SuperAgentManager;
  clients: FakeClient[];
  sessions: SuperSessionUi[];
  reports: { session: SuperSessionUi; report: SuperReport }[];
  /** Pushes seen on the child-transcript channel (incremental, `from`). */
  transcripts: { sessionId: string; from: number; blocks: Block[] }[];
  /** 「请智能体合并」的回调（自动集成没能把改动带回主分支时触发）。 */
  needMerges: { session: SuperSessionUi; reason: string }[];
  /** 合并子会话跑完后的检测结果（宿主据此 toast）。 */
  mergeResults: {
    sourceId: string;
    title: string;
    branch: string;
    merged: boolean;
    failed: boolean;
    detail: string;
  }[];
  /** 「子会话在等你回答」的通知（宿主据此弹系统通知）。 */
  needInputs: SuperSessionUi[];
  /** 管理器写出的 warn 日志（MCP 就绪降级路径据此断言）。 */
  warns: string[];
  /** 宿主 createClient 收到的任务级覆盖（断言 profileId/modelId 穿透）。 */
  clientParams: Array<{ profileId?: string; modelId?: string }>;
}

function makeManager(
  repoRoot: string,
  plan: Plan | Plan[] = "complete",
  mode: SuperIntegrationMode = "merge",
  /** 归属主会话 id（函数形式 = 运行中可变，用例用来模拟「用户切了会话」）。 */
  mainSessionId: string | null | (() => string | null) = "main-1",
  /** 并发上限：排队用例显式注入小值，避免依赖某个写死的常量。 */
  maxConcurrent: number = DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS,
  /** 隔离回收相关设置（默认：完成后回收工作目录、保留分支）。 */
  options: {
    keepWorktree?: boolean;
    maxWorktrees?: number;
    /** 子会话 MCP server（首轮 prompt 前会因此等待 MCP 就绪）。 */
    childMcpServers?: () => McpServer[];
    /** 建好后、交给管理器之前配置 FakeClient（如注入 mcpStatus 返回序列）。 */
    configureClient?: (client: FakeClient) => void;
    /** 效率开关档位（缺省 steady，任务书逐字节不变）。 */
    efficiencyMode?: "steady" | "turbo" | "strict";
    /** 超流体独立模型解析（宿主接线；缺省 = 管理器回落到 currentModel）。 */
    spawnModel?: (spec: SuperTaskSpec) => Promise<string | null>;
    /** 子会话实际命中的具名 API Profile（宿主接线；缺省 = 不回填 profileId）。 */
    spawnProfile?: (spec: SuperTaskSpec) => Promise<string | null>;
  } = {},
): Harness {
  const clients: FakeClient[] = [];
  /** 宿主 createClient 收到的参数（断言任务级 profileId/modelId 穿透）。 */
  const clientParams: Array<{ profileId?: string; modelId?: string }> = [];
  const sessions: SuperSessionUi[] = [];
  const reports: { session: SuperSessionUi; report: SuperReport }[] = [];
  const transcripts: { sessionId: string; from: number; blocks: Block[] }[] = [];
  const needMerges: { session: SuperSessionUi; reason: string }[] = [];
  const mergeResults: Harness["mergeResults"] = [];
  const needInputs: SuperSessionUi[] = [];
  const warns: string[] = [];
  const manager = new SuperAgentManager({
    repoRoot,
    childMcpServers: options.childMcpServers,
    createClient: async (params) => {
      const planForClient = Array.isArray(plan) ? (plan[clients.length] ?? "complete") : plan;
      const client = new FakeClient(params.callbacks, planForClient);
      client.cwd = params.cwd;
      client.allowedRoots = params.allowedRoots;
      client.includeDirectories = params.includeDirectories;
      clientParams.push({
        ...(params.profileId ? { profileId: params.profileId } : {}),
        ...(params.modelId ? { modelId: params.modelId } : {}),
      });
      options.configureClient?.(client);
      clients.push(client);
      return client as unknown as AcpClient;
    },
    onSessionsChanged: (next) => {
      sessions.length = 0;
      sessions.push(...next);
    },
    onReport: (entries) => {
      reports.push(...entries);
    },
    onNeedInput: (session) => {
      needInputs.push(session);
    },
    onNeedAgentMerge: (session, reason) => {
      needMerges.push({ session, reason });
    },
    onMergeResult: (info) => {
      mergeResults.push(info);
    },
    onTranscript: (sessionId, from, blocks) => {
      transcripts.push({ sessionId, from, blocks });
    },
    currentModel: () => "test-model",
    ...(options.spawnModel ? { spawnModel: options.spawnModel } : {}),
    ...(options.spawnProfile ? { spawnProfile: options.spawnProfile } : {}),
    currentMainSessionId: () =>
      typeof mainSessionId === "function" ? mainSessionId() : mainSessionId,
    priceFor: () => ({ input: 1, output: 2 }),
    integrationMode: () => mode,
    maxConcurrentSessions: () => maxConcurrent,
    keepWorktree: () => options.keepWorktree ?? false,
    maxWorktrees: () => options.maxWorktrees ?? 10,
    efficiencyMode: () => options.efficiencyMode ?? "steady",
    log: { info: () => {}, warn: (msg) => warns.push(msg), error: () => {} },
  });
  return {
    manager,
    clients,
    sessions,
    reports,
    transcripts,
    needMerges,
    mergeResults,
    needInputs,
    warns,
    clientParams,
  };
}

/**
 * Poll until the condition holds. The manager's work is asynchronous (git
 * worktree creation + a fake client's handshake), so a fixed sleep is flaky
 * under a loaded test run — polling is both faster and deterministic.
 */
async function until(predicate: () => boolean, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error("condition not met in time");
}

afterAll(async () => {
  setSuperWorktreeRootForTests(null);
  setMergeBackupRootForTests(null);
  // 临时树里的 git 子进程可能刚退出、句柄尚未释放（Windows 上 EPERM），
  // 统一走有界重试 + 只读位兜底；重试耗尽仍失败会如实抛错，不静默吞。
  for (const root of roots) await removeTempDir(root);
  await removeTempDir(testWorktreeRoot);
  await removeTempDir(testBackupRoot);
});

describe("super agent · 自动集成", () => {
  it("完成后自动把分支合并回主工作区（merge 模式）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "commit", "merge");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.integration?.state === "merged");
    await until(() => harness.reports.length > 0);

    const session = harness.sessions[0]!;
    expect(session.integration?.mode).toBe("merge");
    expect(session.integration?.needsAction).toBeFalsy();
    // 子会话的提交真的回到了主工作区。
    expect(existsSync(path.join(repo, "child.txt"))).toBe(true);
    expect(readFileSync(path.join(repo, "child.txt"), "utf8").replace(/\r\n/g, "\n")).toBe("from child\n");
    // 上报时已带上集成结果，主会话据此转述。
    expect(
      harness.reports.some((r) => r.report.state === "ready" && r.session.integration?.state === "merged"),
    ).toBe(true);
  }, 30000);

  it("超流体没提交时宿主代提交，再正常自动合并", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "edit", "merge");
    harness.manager.spawn({ title: "写文件", task: "把文件写出来但不提交" });
    await until(() => harness.sessions[0]?.integration?.state === "merged");

    const session = harness.sessions[0]!;
    expect(session.integration?.needsAction).toBeFalsy();
    // 宿主补的提交让自动合并真的把文件带回了主工作区。
    expect(existsSync(path.join(repo, "partial.txt"))).toBe(true);
    expect(
      session.reports.some((report) => report.summary.includes("宿主已代超流体提交")),
    ).toBe(true);
  }, 30000);

  it("主工作区的未跟踪文件与无关改动不再挡路：照常合并且本地改动原样保留", async () => {
    const repo = makeRepo();
    // 两种最常见的「脏」：未跟踪文件 + 与子会话无关的已跟踪改动。
    writeFileSync(path.join(repo, "untracked.txt"), "screenshot\n", "utf8");
    writeFileSync(path.join(repo, "a.txt"), "local edit\n", "utf8");

    const harness = makeManager(repo, "commit", "merge");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.integration?.state === "merged");
    await until(() => harness.reports.length > 0);

    const session = harness.sessions[0]!;
    expect(session.integration?.needsAction).toBeFalsy();
    expect(session.integration?.detail).toContain("原样保留");
    // 子会话的改动回到了主工作区……
    expect(existsSync(path.join(repo, "child.txt"))).toBe(true);
    // ……而用户自己的未提交改动一个字都没被覆盖。
    expect(readFileSync(path.join(repo, "a.txt"), "utf8").replace(/\r\n/g, "\n")).toBe("local edit\n");
    expect(readFileSync(path.join(repo, "untracked.txt"), "utf8").replace(/\r\n/g, "\n")).toBe(
      "screenshot\n",
    );
    expect(harness.reports.at(-1)?.report.state).toBe("ready");
  }, 30000);

  it("主工作区的改动与超流体改动重叠时跳过，并列出重叠文件", async () => {
    const repo = makeRepo();
    writeFileSync(path.join(repo, "a.txt"), "local edit\n", "utf8");

    const harness = makeManager(repo, "commit-a", "merge");
    harness.manager.spawn({ title: "改 a.txt", task: "干活" });
    await until(() => harness.sessions[0]?.integration?.state === "skipped");
    await until(() => harness.reports.length > 0);

    const session = harness.sessions[0]!;
    expect(session.integration?.needsAction).toBe(true);
    expect(session.integration?.detail).toContain("重叠");
    expect(session.integration?.detail).toContain("a.txt");
    // 用户的改动没有被覆盖，分支保留。
    expect(readFileSync(path.join(repo, "a.txt"), "utf8").replace(/\r\n/g, "\n")).toBe("local edit\n");
    expect(harness.reports.at(-1)?.report.state).toBe("blocked");
  }, 30000);

  it("slash 回合派发的任务：主工作区重叠改动备份后合并成功，原文可从备份找回", async () => {
    const repo = makeRepo();
    writeFileSync(path.join(repo, "a.txt"), "local edit\n", "utf8");

    const harness = makeManager(repo, "commit-a", "merge");
    harness.manager.spawn({
      title: "改 a.txt",
      task: "干活",
      originSlashCommand: true,
    });
    await until(() => harness.sessions[0]?.integration?.state === "merged");
    await until(() => harness.reports.length > 0);

    const session = harness.sessions[0]!;
    expect(session.originSlashCommand).toBe(true);
    expect(session.integration?.needsAction).toBeFalsy();
    expect(session.integration?.detail).toContain("备份");
    // 子会话的改动合进来了……
    expect(readFileSync(path.join(repo, "a.txt"), "utf8").replace(/\r\n/g, "\n")).toBe("child side\n");
    // ……用户的原文在仓库外的备份里，能找回。
    const backupDirs = readdirSync(testBackupRoot, { withFileTypes: true }).filter(
      (entry) =>
        entry.isDirectory() &&
        existsSync(path.join(testBackupRoot, entry.name, "iflow-merge-backup.json")),
    );
    expect(backupDirs.length).toBeGreaterThan(0);
    const backup = path.join(testBackupRoot, backupDirs.at(-1)!.name);
    expect(readFileSync(path.join(backup, "a.txt"), "utf8").replace(/\r\n/g, "\n")).toBe(
      "local edit\n",
    );
    expect(harness.needMerges).toHaveLength(0);
  }, 30000);

  it("非 slash 派发的任务（显式 originSlashCommand:false）仍拒绝重叠合并", async () => {
    const repo = makeRepo();
    writeFileSync(path.join(repo, "a.txt"), "local edit\n", "utf8");

    const harness = makeManager(repo, "commit-a", "merge");
    harness.manager.spawn({
      title: "改 a.txt",
      task: "干活",
      originSlashCommand: false,
    });
    await until(() => harness.sessions[0]?.integration?.state === "skipped");

    expect(harness.sessions[0]?.integration?.detail).toContain("重叠");
    expect(readFileSync(path.join(repo, "a.txt"), "utf8").replace(/\r\n/g, "\n")).toBe("local edit\n");
  }, 30000);

  it("改动没能自动合并时，自动请主会话智能体合并（不再等用户点按钮）", async () => {
    const repo = makeRepo();
    writeFileSync(path.join(repo, "a.txt"), "local edit\n", "utf8");

    const harness = makeManager(repo, "commit-a", "merge");
    harness.manager.spawn({ title: "改 a.txt", task: "干活" });
    await until(() => harness.needMerges.length > 0);

    const request = harness.needMerges[0]!;
    expect(request.session.id).toBe(harness.sessions[0]?.id);
    // 原因如实带给宿主（它会写进请求提示词，智能体据此知道背景）。
    // 提示词是英文的，所以这里断言的是英文原因。
    expect(request.reason).toContain("overlap");
  }, 30000);

  it("自动合并成功时不再打扰智能体", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "commit", "merge");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.integration?.state === "merged");
    expect(harness.needMerges).toHaveLength(0);
  }, 30000);

  it("自动合并成功后清理 worktree 与本地分支，记录保留", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "commit", "merge");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.integration?.state === "merged");

    const session = harness.sessions[0]!;
    const worktree = session.isolation.path;
    const branch = session.isolation.branch!;

    await until(() => harness.sessions[0]?.isolation.released === true);
    // 磁盘上的 worktree 与分支都清掉了……
    expect(existsSync(worktree)).toBe(false);
    expect(gitOut(repo, "branch", "--list", branch).trim()).toBe("");
    // ……而看板记录还在（分支名 / 路径留作追溯）。
    expect(harness.sessions[0]?.id).toBe(session.id);
    expect(harness.sessions[0]?.isolation.branch).toBe(branch);
    // 合并回来的文件确实在主工作区。
    expect(existsSync(path.join(repo, "child.txt"))).toBe(true);
  }, 30000);

  it("合并超流体合入后，worktree 里还有未提交改动时保留目录与分支（绝不丢数据）", async () => {
    const repo = makeRepo();
    // 第一个子会话在 worktree 里提交；第二个是合并子会话（主仓工作区档）。
    // keepWorktree=true：默认完成后会回收目录，而本用例要往目录里写 leftover。
    const harness = makeManager(
      repo,
      ["commit", "merge"],
      "manual",
      "main-1",
      DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS,
      { keepWorktree: true },
    );
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    // 宿主在终态之后还会检查 worktree 并可能代提交（`git add -A`）。ready 上报
    // 发生在那之后，是这条尾巴结束的确定信号 —— 否则我们写的文件会被顺带提交。
    await until(() => harness.reports.some((entry) => entry.report.state === "ready"));

    const worktree = harness.sessions[0]!.isolation.path;
    const branch = harness.sessions[0]!.isolation.branch!;
    // 子会话结束后又留下一份未提交内容（重试现场 / 用户手动改过）。
    writeFileSync(path.join(worktree, "leftover.txt"), "keep me\n", "utf8");

    // 派一个合并子会话：它在主仓工作区里把分支真的合进来。
    const merge = await harness.manager.spawnMerge({
      source: harness.sessions[0]!,
      task: `[merge task]\n执行 \`git merge --no-ff ${branch}\``,
      title: `合并分支 ${branch}`,
    });
    expect(merge).not.toBeNull();
    await until(() => harness.mergeResults.length > 0);

    // 合并已确认，但目录不干净 → 不删、不标 released、分支保留。
    expect(harness.mergeResults[0]?.merged).toBe(true);
    expect(harness.sessions[0]?.integration?.state).toBe("merged");
    expect(harness.sessions[0]?.isolation.released).toBeFalsy();
    expect(existsSync(path.join(worktree, "leftover.txt"))).toBe(true);
    expect(readFileSync(path.join(worktree, "leftover.txt"), "utf8").replace(/\r\n/g, "\n")).toBe(
      "keep me\n",
    );
    expect(gitOut(repo, "branch", "--list", branch)).toContain(branch);
  }, 30000);

  it("manual 模式不触发自动合并请求（用户要自己收拾分支）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "commit", "manual");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    expect(harness.needMerges).toHaveLength(0);
  }, 30000);

  it("预演发现冲突时不启动合并，仓库保持原状", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "commit-a-gated", "merge");
    harness.manager.spawn({ title: "改 a.txt", task: "干活" });
    // 子会话先完成自己的提交，再让主分支上出现冲突改动。
    await until(() => Boolean(harness.clients[0]?.releasePrompt));
    writeFileSync(path.join(repo, "a.txt"), "main side\n", "utf8");
    git(repo, "add", "-A");
    git(repo, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "main side");
    harness.clients[0]!.releasePrompt!();

    await until(() => harness.sessions[0]?.integration?.state === "conflict");
    // 冲突在预演阶段就被识别 → 真正的 merge 没启动 → 没有 MERGE_HEAD、文件未被改写。
    expect(existsSync(path.join(repo, ".git", "MERGE_HEAD"))).toBe(false);
    expect(readFileSync(path.join(repo, "a.txt"), "utf8").replace(/\r\n/g, "\n")).toBe("main side\n");
  }, 30000);

  it("manual 模式不做任何自动集成", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "commit", "manual");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    expect(harness.sessions[0]?.integration).toBeUndefined();
    expect(existsSync(path.join(repo, "child.txt"))).toBe(false);
  }, 30000);

  it("超流体没有产生提交时如实标注无需合并（不需要用户动手）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "merge");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.integration?.state === "not_needed");
    await until(() => harness.reports.length > 0);

    const session = harness.sessions[0]!;
    expect(session.integration?.detail).toContain("没有产生任何提交");
    expect(session.integration?.needsAction).toBeFalsy();
    expect(harness.reports.at(-1)?.report.state).toBe("ready");
    // 没有任何东西可合并 → 不该白跑一轮「让智能体合并」。
    expect(harness.needMerges).toHaveLength(0);
  }, 30000);

  it("合并超流体的结果由只读 git 检测写入 integration：没并入就如实说仍保留", async () => {
    const repo = makeRepo();
    // 合并子会话什么都不做（只汇报自己干了活）—— 宿主不能信它的自述。
    const harness = makeManager(repo, ["commit", "merge-noop"], "manual");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    const branch = harness.sessions[0]!.isolation.branch!;

    const merge = await harness.manager.spawnMerge({
      source: harness.sessions[0]!,
      task: `[merge task]\n执行 \`git merge --no-ff ${branch}\``,
      title: `合并分支 ${branch}`,
    });
    expect(merge).not.toBeNull();
    await until(() => harness.mergeResults.length > 0);

    // 分支没并入 → 如实记「仍保留」，绝不谎报成功。
    expect(harness.mergeResults[0]?.merged).toBe(false);
    expect(harness.mergeResults[0]?.branch).toBe(branch);
    const integration = harness.sessions[0]?.integration;
    expect(integration?.state).not.toBe("merged");
    expect(integration?.needsAction).toBe(true);
    expect(integration?.detail).toContain(branch);
    // 改动没回到主工作区。
    expect(existsSync(path.join(repo, "child.txt"))).toBe(false);
  }, 30000);

  it("合并超流体真的合入后：integration 记为已合并，改动回到主工作区", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, ["commit", "merge"], "manual");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    const branch = harness.sessions[0]!.isolation.branch!;

    const merge = await harness.manager.spawnMerge({
      source: harness.sessions[0]!,
      task: `[merge task]\n执行 \`git merge --no-ff ${branch}\``,
      title: `合并分支 ${branch}`,
    });
    expect(merge).not.toBeNull();
    await until(() => harness.mergeResults.length > 0);

    expect(harness.mergeResults[0]?.merged).toBe(true);
    const integration = harness.sessions[0]?.integration;
    expect(integration?.state).toBe("merged");
    expect(integration?.detail).toContain(branch);
    expect(integration?.needsAction).toBeFalsy();
    // 子会话的改动真的回到了主工作区。
    expect(existsSync(path.join(repo, "child.txt"))).toBe(true);
    // 合并子会话自己没有分支：它不进入「自动合并它的分支」那条流程。
    const mergeSession = harness.sessions.find((s) => s.id === merge!.id);
    expect(mergeSession?.isolation.kind).toBe("repo");
    expect(mergeSession?.isolation.branch).toBeUndefined();
    expect(mergeSession?.integration).toBeUndefined();
  }, 30000);
});

describe("super agent · 合并超流体（主仓工作区档）", () => {
  it("合并超流体跑在主仓工作区：cwd / allowedRoots / includeDirectories 都是主仓根", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, ["commit", "merge-noop"], "manual");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    const branch = harness.sessions[0]!.isolation.branch!;

    const merge = await harness.manager.spawnMerge({
      source: harness.sessions[0]!,
      task: `[merge task]\n执行 \`git merge --no-ff ${branch}\``,
      title: `合并分支 ${branch}`,
    });
    expect(merge).not.toBeNull();
    await until(() => harness.clients.length === 2);

    const client = harness.clients[1]!;
    // 工作目录就是主仓根（合并只能在目标分支所在的工作区发生）。
    expect(client.cwd).toBe(repo);
    expect(client.allowedRoots).toEqual([repo]);
    // CLI 侧 isPathWithinWorkspace 与宿主 resolveAgentPath 同源：主仓根必须
    // 显式交给 CLI，否则它读不到主仓文件。
    expect(client.includeDirectories).toEqual([repo]);
    // 合并子会话必须带上机械工具黑名单（嵌套派发工具被剔除），否则任务书
    // 里的硬边界就只是提示词约束。
    expect(client.newSessionRequests[0]?.settings).toEqual({
      disallowed_tools: ["task", "super-agent"],
    });

    // 隔离档位是 repo：没有自己的分支，也没有 worktree。
    const mergeSession = harness.sessions.find((s) => s.id === merge!.id);
    expect(mergeSession?.isolation.kind).toBe("repo");
    expect(mergeSession?.isolation.path).toBe(repo);
    expect(mergeSession?.isolation.branch).toBeUndefined();
  }, 30000);

  it("repo 档预检拦截破坏性 git 命令：终止合并超流体并留下可见原因", async () => {
    const repo = makeRepo();
    // 合并子会话停在 prompt 里，测试在「命令即将执行」的帧上注入破坏性命令。
    const harness = makeManager(repo, ["commit", "hang"], "manual");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    const branch = harness.sessions[0]!.isolation.branch!;

    const merge = await harness.manager.spawnMerge({
      source: harness.sessions[0]!,
      task: `[merge task]\n执行 \`git merge --no-ff ${branch}\``,
      title: `合并分支 ${branch}`,
    });
    expect(merge).not.toBeNull();
    await until(() => harness.clients.length === 2);
    const client = harness.clients[1]!;
    await until(() => client.prompts.length === 1);

    client.callbacks.onSessionUpdate?.({
      sessionId: "sub",
      update: {
        sessionUpdate: "tool_call_update",
        toolCallId: "t1",
        toolName: "run_shell_command",
        kind: "execute",
        status: "in_progress",
        title: "git reset --hard",
        args: { command: "git reset --hard" },
      },
    } as never);

    await until(() => harness.sessions.find((s) => s.id === merge!.id)?.status === "failed");
    const mergeSession = harness.sessions.find((s) => s.id === merge!.id);
    // 不能静默放行：子会话被终止，原因写进 failed（主会话汇报读的正是它）。
    expect(mergeSession?.error).toContain("Host guard");
    expect(mergeSession?.error).toContain("git reset --hard");
    expect(client.disposed).toBe(true);
  }, 30000);

  it("真合并子会话的 git push 仍按合并边界拦截（宿主从 mergeTargets 传 mergeChild）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, ["commit", "hang"], "manual");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    const branch = harness.sessions[0]!.isolation.branch!;

    const merge = await harness.manager.spawnMerge({
      source: harness.sessions[0]!,
      task: `[merge task]\n执行 \`git merge --no-ff ${branch}\``,
      title: `合并分支 ${branch}`,
    });
    expect(merge).not.toBeNull();
    await until(() => harness.clients.length === 2);
    const client = harness.clients[1]!;
    await until(() => client.prompts.length === 1);

    client.callbacks.onSessionUpdate?.({
      sessionId: "sub",
      update: {
        sessionUpdate: "tool_call_update",
        toolCallId: "t1",
        toolName: "run_shell_command",
        kind: "execute",
        status: "in_progress",
        title: "git push origin main",
        args: { command: "git push origin main" },
      },
    } as never);

    await until(() => harness.sessions.find((s) => s.id === merge!.id)?.status === "failed");
    const mergeSession = harness.sessions.find((s) => s.id === merge!.id);
    expect(mergeSession?.error).toContain("Host guard");
    expect(mergeSession?.error).toContain("merge-only boundary");
    expect(client.disposed).toBe(true);
  }, 30000);

  it("清理合并超流体只移除记录，绝不删主仓工作区", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, ["commit", "merge-noop"], "manual");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    const branch = harness.sessions[0]!.isolation.branch!;

    const merge = await harness.manager.spawnMerge({
      source: harness.sessions[0]!,
      task: `[merge task]\n执行 \`git merge --no-ff ${branch}\``,
      title: `合并分支 ${branch}`,
    });
    expect(merge).not.toBeNull();
    await until(() => harness.mergeResults.length > 0);

    const cleaned = await harness.manager.cleanup(merge!.id);
    expect(cleaned.ok).toBe(true);
    // 主仓根还在，里面的一切都没被动过。
    expect(existsSync(repo)).toBe(true);
    expect(readFileSync(path.join(repo, "a.txt"), "utf8").replace(/\r\n/g, "\n")).toBe("one\n");
    expect(existsSync(path.join(repo, ".git"))).toBe(true);
    // 记录也没了。
    expect(harness.manager.get(merge!.id)).toBeUndefined();
  }, 30000);

  it("同一时刻只能有一个合并超流体（主仓工作区没有版本隔离）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, ["commit", "hang", "merge-noop"], "manual");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    const branch = harness.sessions[0]!.isolation.branch!;

    const first = await harness.manager.spawnMerge({
      source: harness.sessions[0]!,
      task: `[merge task]\n执行 \`git merge --no-ff ${branch}\``,
      title: `合并分支 ${branch}`,
    });
    expect(first).not.toBeNull();
    await until(() => harness.clients.length === 2);

    // 第一个还在跑 → 第二个不派（并发合并同一个仓库会把状态搅乱）。
    const second = await harness.manager.spawnMerge({
      source: harness.sessions[0]!,
      task: `[merge task]\n执行 \`git merge --no-ff ${branch}\``,
      title: `合并分支 ${branch}`,
    });
    expect(second).toBeNull();

    await harness.manager.cancel(first!.id);
  }, 30000);

  it("合并超流体的提示词写死边界：不许 git add -A / commit -a / stash", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, ["commit", "merge-noop"], "manual");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    const branch = harness.sessions[0]!.isolation.branch!;

    const merge = await harness.manager.spawnMerge({
      source: harness.sessions[0]!,
      task: `[merge task]\n执行 \`git merge --no-ff ${branch}\``,
      title: `合并分支 ${branch}`,
    });
    expect(merge).not.toBeNull();
    await until(() => (harness.clients[1]?.prompts.length ?? 0) === 1);

    const prompt = harness.clients[1]?.prompts[0] ?? "";
    // 主仓工作区档：允许合并，但绝不能卷走用户未提交的其它改动。
    expect(prompt).toContain("git merge --no-ff");
    expect(prompt).toContain("`git add -A`");
    expect(prompt).toContain("`git commit -a`");
    expect(prompt).toContain("`git stash`");
    // 也不能让子会话自己提交：合并提交就是交付物。
    expect(prompt).not.toContain("git add -A && git commit");
    expect(prompt).toContain("do not create commits of your own");
  }, 30000);
});
