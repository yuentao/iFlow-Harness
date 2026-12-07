import { describe, it, expect, afterAll, beforeAll, vi } from "vitest";

// 本文件跑真实 git（建仓 / worktree / 自动集成），在 CI runner 与全量并发下
// 单个用例可能跑十几秒。按文件放宽超时，不动全局 testTimeout。
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 });
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { removeTempDir } from "./helpers/temp-dir";
import {
  SuperAgentManager,
  MAX_INLINE_IMAGE_BYTES,
  SUPER_PENDING_TIMEOUT_MS,
  SUPER_MCP_READY_TIMEOUT_MS,
  SUPER_MCP_PRESESSION_TIMEOUT_MS,
  waitForChildMcpReady,
} from "../src/panel/super-agent.js";
import {
  SuperAgentHost,
  SUPER_MCP_BROKER_READY_TIMEOUT_MS,
  type SuperAgentHostCallbacks,
} from "../src/panel/super-agent-host.js";
import { DEFAULT_PREWARM_SERVER_TIMEOUT_MS } from "../src/acp/mcp-broker.js";
import {
  setSuperWorktreeRootForTests,
  superRepoKey,
  superWorktreeRoot,
} from "../src/panel/worktree.js";

import type { AcpClient, AcpClientCallbacks } from "../src/acp/client.js";
import type { ContentBlock, McpServer, UserQuestion } from "../src/acp/protocol.js";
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

beforeAll(() => {
  setSuperWorktreeRootForTests((repo) => path.join(testWorktreeRoot, superRepoKey(repo)));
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
  /** MCP 就绪等待测试用：mcpStatus 返回的 servers（含真实 toolCount）。 */
  mcpStatusServers: Record<string, unknown> = {};
  /** 事件顺序记录（"mcpStatus" / "prompt"）：断言等待发生在首轮 prompt 之前。 */
  eventLog: string[] = [];
  disposed = false;
  cwd = "";
  allowedRoots: string[] = [];
  /** 传给 CLI 的 `--include-directories`（工作目录之外的额外可读写根）。 */
  includeDirectories: string[] = [];
  /** `session/new` 的请求参数（断言子会话不传主会话的 settings）。 */
  newSessionRequests: Array<Record<string, unknown> | undefined> = [];
  /** 每次 `session/new` 返回的 sessionId（重建会话用例断言 prompt 用新会话）。 */
  sessionIds: string[] = [];
  /** 每次 `mcpStatus` 传入的 sessionId（建会话前必须为空串）。 */
  mcpStatusSessionIds: string[] = [];
  /** 首轮 prompt 使用的 sessionId（重建会话用例断言与第二次 newSession 一致）。 */
  promptSessionIds: string[] = [];
  /**
   * 自定义 `mcpStatus` 实现（精确控制建会话前 / 后的发现时序与可用性）。
   * 设置后覆盖默认的 `mcpStatusStates` / `mcpStatusServers` 序列。
   */
  mcpStatusImpl?: (call: number) => Promise<{
    available: boolean;
    discoveryState?: string;
    servers: Record<string, unknown>;
  }>;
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

  async mcpStatus(sessionId = ""): Promise<{
    available: boolean;
    discoveryState?: string;
    servers: Record<string, unknown>;
  }> {
    this.eventLog.push("mcpStatus");
    this.mcpStatusSessionIds.push(sessionId);
    if (this.mcpStatusImpl) return this.mcpStatusImpl(this.mcpStatusSessionIds.length - 1);
    const state =
      this.mcpStatusStates.length > 1 ? this.mcpStatusStates.shift() : this.mcpStatusStates[0];
    return { available: true, discoveryState: state, servers: this.mcpStatusServers };
  }

  async newSession(request?: Record<string, unknown>): Promise<{ sessionId: string }> {
    this.newSessionRequests.push(request);
    if (this.plan === "gate-session") {
      // 准备阶段挂起：测试可以在这个窗口里中断子会话。
      await new Promise<void>((resolve) => {
        this.releaseSession = resolve;
      });
    }
    const sessionId = `sub-${this.prompts.length}-${Math.random().toString(36).slice(2, 8)}`;
    this.sessionIds.push(sessionId);
    return { sessionId };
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
    this.promptSessionIds.push(request.sessionId);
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
  /** 管理器写出的 info 日志（断言 MCP 就绪日志如实记录 status/toolCount）。 */
  infos: string[];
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
    /** 宿主 broker 预热就绪等待（派发前 await，可注入 gate / 永不 settle）。 */
    mcpReady?: () => Promise<void>;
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
  const infos: string[] = [];
  const manager = new SuperAgentManager({
    repoRoot,
    childMcpServers: options.childMcpServers,
    mcpReady: options.mcpReady,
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
    log: { info: (msg) => infos.push(msg), warn: (msg) => warns.push(msg), error: () => {} },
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
    infos,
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
  // 临时树里的 git 子进程可能刚退出、句柄尚未释放（Windows 上 EPERM），
  // 统一走有界重试 + 只读位兜底；重试耗尽仍失败会如实抛错，不静默吞。
  for (const root of roots) await removeTempDir(root);
  await removeTempDir(testWorktreeRoot);
});

describe("super agent · 编排", () => {
  it("派发的超流体在自己的 worktree 里跑，边界只含 worktree", async () => {
    const repo = makeRepo();
    // 本用例验的是「隔离环境真的建出来了、它就是子会话的 cwd」，因此必须
    // 让 worktree 活过断言：正常完成后的默认收尾会**立刻**删掉工作目录
    // （`keepWorktree` 默认关；「没有产生任何提交」还会走空分支释放路径），
    // 于是 existsSync 与回收赛跑 —— Windows 上 git 慢一个节拍就侥幸通过，
    // ubuntu 上 git 快就直接 false（2026-11-15 CI 实测形态）。这里按本文件
    // 其它需要保留现场的用例同样处理：keepWorktree=true + 子会话提交一次 +
    // manual 集成（不触发自动合并，也就不会被「合并成功即释放」删掉）。
    // 默认回收 / 分支保留的语义由 test/super-worktree-recycle.test.ts 专门覆盖。
    const harness = makeManager(
      repo,
      "commit",
      "manual",
      "main-1",
      DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS,
      { keepWorktree: true },
    );
    harness.manager.spawn({ title: "改登录", task: "修好 src/auth.ts" });
    await until(() => harness.sessions[0]?.status === "completed");

    const session = harness.sessions[0];
    expect(session?.status).toBe("completed");
    expect(session?.isolation.kind).toBe("git_worktree");
    expect(session?.isolation.branch).toContain("iflow/super/");
    expect(existsSync(session?.isolation.path ?? "")).toBe(true);
    // 工作副本落在实现解析出的 worktree 根下：默认主仓外的兄弟目录（避免祖先
    // AGENTS.md 重复注入），安全检查不通过时才回退主仓内 `.iflow/super/worktrees`。
    // 不再写死旧位置 —— 那条断言随根位置迁移早已过时。
    expect(
      path.resolve(session?.isolation.path ?? "").startsWith(path.resolve(superWorktreeRoot(repo))),
    ).toBe(true);

    const client = harness.clients[0];
    expect(client).toBeDefined();
    // 关键：子会话看不到主工作区。
    expect(client?.cwd).toBe(session?.isolation.path);
    expect(client?.allowedRoots).toEqual([session?.isolation.path]);
    expect(client?.cwd).not.toBe(repo);

    // 收尾信号：宿主在 finally 里回收进程（dispose）之前已经把 worktree 里的
    // 收尾 git（`git status` 之类）跑完，之后不会再动这个目录。等它再结束，
    // 否则单跑这一个用例时 afterAll 的 `rmSync` 可能在 Windows 上撞上仍以
    // worktree 为 cwd 的 git 进程，报 EPERM（目录留在临时目录里）。
    await until(() => Boolean(harness.clients[0]?.disposed));
  }, 30000);

  it("超流体的 session/new 不带主会话 settings（超流体必须保留 task 工具）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo);
    harness.manager.spawn({ title: "改登录", task: "修好 src/auth.ts" });
    await until(() => harness.sessions[0]?.status === "completed");

    const request = harness.clients[0]?.newSessionRequests[0];
    expect(request).toBeDefined();
    // 主会话经 `settings.allowed_tools`（白名单）与 `settings.disallowed_tools`
    // 机械剔除全部读取/写入/执行工具；子会话刻意不传 settings —— 实现与探查
    // 都只允许在子会话里跑，内置工具（含 task）必须齐全。MCP 服务器另算：
    // 子会话进程默认在启动参数层面整体移除（见 panel-spawn-env 的 argv 断言），
    // 那是进程级开关，不是 session/new 的 settings。
    expect(request?.settings).toBeUndefined();
    expect(JSON.stringify(request ?? {})).not.toContain("disallowed_tools");
    expect(JSON.stringify(request ?? {})).not.toContain("allowed_tools");
    expect(request?.cwd).toBe(harness.sessions[0]?.isolation.path);
    // 没配置 MCP server 时首轮 prompt 前不查询就绪状态（无 broker 场景不空等）。
    expect(harness.clients[0]?.eventLog).not.toContain("mcpStatus");
  }, 30000);

  it("配置 MCP 时首轮 prompt 前会等待工具就绪（discoveryState 到 completed 才发）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        // 前两次 in_progress，第三次起 completed —— 必须等到稳定才发 prompt。
        client.mcpStatusStates = ["in_progress", "in_progress", "completed"];
      },
    });
    // 极小轮询间隔 / 上限：测试不等真实 4 秒，也不碰真实 CLI。
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpReadyTimeoutMs = 500;
    harness.manager.mcpPresessionTimeoutMs = 500;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");

    const child = harness.clients[0]!;
    const statusCalls = child.eventLog.filter((e) => e === "mcpStatus").length;
    expect(statusCalls).toBeGreaterThanOrEqual(3);
    expect(child.eventLog[0]).toBe("mcpStatus");
    expect(child.eventLog.indexOf("prompt")).toBeGreaterThan(
      child.eventLog.lastIndexOf("mcpStatus"),
    );
    expect(child.prompts).toHaveLength(1);
    expect(harness.warns.some((w) => w.includes("等待 MCP 工具就绪超过"))).toBe(false);
  }, 30000);

  it("配置 MCP 但发现一直不完成时，有界超时后照常发送首轮 prompt（不永久卡住）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        // 永远 in_progress —— 逼出超时降级路径。
        client.mcpStatusStates = ["in_progress"];
      },
    });
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpReadyTimeoutMs = 40;
    harness.manager.mcpPresessionTimeoutMs = 40;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");

    const child = harness.clients[0]!;
    // 超时后 prompt 照常发出，子会话正常完成 —— 绝不为等 MCP 永久卡住。
    expect(child.eventLog).toContain("prompt");
    expect(child.prompts).toHaveLength(1);
    expect(harness.sessions[0]?.status).toBe("completed");
    // 降级如实记日志，而不是假装「已就绪」。
    expect(harness.warns.some((w) => w.includes("等待 MCP 工具就绪超过"))).toBe(true);
  }, 30000);

  it("MCP server 已 connected 且 toolCount>0 时，即使 discoveryState=not_started 也立即就绪", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        // 死字段恒为 not_started，但工具已真实注册（connected + toolCount>0）。
        client.mcpStatusStates = ["not_started"];
        client.mcpStatusServers = {
          "broker-a": {
            status: "connected", toolCount: 3, promptCount: 0, tools: [], prompts: [],
          },
        };
      },
    });
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpReadyTimeoutMs = 500;
    harness.manager.mcpPresessionTimeoutMs = 500;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");

    const child = harness.clients[0]!;
    // 真实工具注册信号一到就发 prompt：不再因为死字段空等满超时。
    // 建会话前主门 + 建会话后第二道保险各查一次（后者立即命中）。
    expect(child.eventLog.filter((e) => e === "mcpStatus")).toHaveLength(2);
    expect(child.eventLog.indexOf("prompt")).toBeGreaterThan(child.eventLog.lastIndexOf("mcpStatus"));
    expect(harness.warns.some((w) => w.includes("等待 MCP 工具就绪超过"))).toBe(false);
    expect(harness.warns.some((w) => w.includes("首轮可能缺 MCP 工具"))).toBe(false);
    // 日志如实记录 not_started 与真实 toolCount。
    expect(
      harness.infos.some((i) => i.includes("discoveryState=not_started") && i.includes("tools=3")),
    ).toBe(true);
  }, 30000);

  it("MCP server 仍 connecting 且 toolCount=0 时继续等到超时，并如实记录状态", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        client.mcpStatusStates = ["not_started"];
        client.mcpStatusServers = {
          "broker-a": {
            status: "connecting", toolCount: 0, promptCount: 0, tools: [], prompts: [],
          },
        };
      },
    });
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpReadyTimeoutMs = 60;
    harness.manager.mcpPresessionTimeoutMs = 60;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");

    const child = harness.clients[0]!;
    // connecting 不是 settled：继续轮询，不会提前误判就绪。
    expect(child.eventLog.filter((e) => e === "mcpStatus").length).toBeGreaterThan(1);
    expect(child.eventLog).toContain("prompt");
    expect(
      harness.warns.some((w) => w.includes("等待 MCP 工具就绪超过") && w.includes("tools=0")),
    ).toBe(true);
    expect(harness.warns.some((w) => w.includes("首轮可能缺 MCP 工具"))).toBe(false);
  }, 30000);

  it("discoveryState=completed 但 server toolCount=0 且无 error 时不得判就绪，超时后仍派发并记录明细", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        // 内核吞错后无条件置 completed，但工具实际没挂上：不能提前放行。
        client.mcpStatusStates = ["completed"];
        client.mcpStatusServers = {
          "broker-a": {
            status: "connected", toolCount: 0, promptCount: 0, tools: [], prompts: [],
          },
        };
      },
    });
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpReadyTimeoutMs = 60;
    harness.manager.mcpPresessionTimeoutMs = 60;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");

    const child = harness.clients[0]!;
    // 死字段 completed 不足以放行：继续轮询到超时，再照常派发。
    expect(child.eventLog.filter((e) => e === "mcpStatus").length).toBeGreaterThan(1);
    expect(child.eventLog).toContain("prompt");
    expect(child.prompts).toHaveLength(1);
    const timeoutWarn = harness.warns.find((w) => w.includes("等待 MCP 工具就绪超过"));
    expect(timeoutWarn).toBeDefined();
    expect(timeoutWarn).toContain("未就绪 server：[broker-a=connected(tools=0)]");
  }, 30000);

  it("discoveryState=completed 且所有非 disabled server 已 settled 时立即就绪", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        client.mcpStatusStates = ["completed"];
        client.mcpStatusServers = {
          apipost: { status: "connected", toolCount: 8, promptCount: 0, tools: [], prompts: [] },
          // 带明确 error 的失败 server 也算 settled。
          figma: { status: "disconnected", toolCount: 0, promptCount: 0, tools: [], prompts: [], error: "spawn ENOENT" },
          // connected + toolCount=0 但用户主动 disabled，不参与判定。
          legacy: { status: "connected", toolCount: 0, promptCount: 0, tools: [], prompts: [], disabled: true },
        };
      },
    });
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpReadyTimeoutMs = 500;
    harness.manager.mcpPresessionTimeoutMs = 500;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");

    const child = harness.clients[0]!;
    expect(child.eventLog.filter((e) => e === "mcpStatus")).toHaveLength(2);
    expect(child.eventLog.indexOf("prompt")).toBeGreaterThan(child.eventLog.lastIndexOf("mcpStatus"));
    expect(harness.warns.some((w) => w.includes("等待 MCP 工具就绪超过"))).toBe(false);
  }, 30000);

  it("多个 server 只有一个有工具、其余仍 connecting 时不得提前判就绪", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        client.mcpStatusStates = ["in_progress"];
        client.mcpStatusServers = {
          apipost: { status: "connected", toolCount: 8, promptCount: 0, tools: [], prompts: [] },
          chrome: { status: "connecting", toolCount: 0, promptCount: 0, tools: [], prompts: [] },
          figma: { status: "connecting", toolCount: 0, promptCount: 0, tools: [], prompts: [] },
        };
      },
    });
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpReadyTimeoutMs = 60;
    harness.manager.mcpPresessionTimeoutMs = 60;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");

    const child = harness.clients[0]!;
    // 1/3 就绪且有 8 个工具也不算整体就绪：继续轮询到超时再照常派发。
    expect(child.eventLog.filter((e) => e === "mcpStatus").length).toBeGreaterThan(1);
    expect(child.eventLog).toContain("prompt");
    expect(harness.warns.some((w) => w.includes("等待 MCP 工具就绪超过") && w.includes("tools=8"))).toBe(true);
  }, 30000);

  it("所有 server 已注册工具（含 disconnected+toolCount>0）或带 error 后立即就绪，disabled 不参与判定", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        client.mcpStatusStates = ["not_started"];
        client.mcpStatusServers = {
          apipost: { status: "connected", toolCount: 8, promptCount: 0, tools: [], prompts: [] },
          // HTTP 流在 tools/list 之后关闭属正常：disconnected 但工具已挂上，算就绪。
          chrome: { status: "disconnected", toolCount: 4, promptCount: 0, tools: [], prompts: [] },
          figma: { status: "disconnected", toolCount: 0, promptCount: 0, tools: [], prompts: [], error: "spawn ENOENT" },
          // connected 但 toolCount=0 不算就绪，所以这里必须是 disabled 才不拖住判定。
          legacy: { status: "connected", toolCount: 0, promptCount: 0, tools: [], prompts: [], disabled: true },
        };
      },
    });
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpReadyTimeoutMs = 500;
    harness.manager.mcpPresessionTimeoutMs = 500;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");

    const child = harness.clients[0]!;
    expect(child.eventLog.filter((e) => e === "mcpStatus")).toHaveLength(2);
    expect(child.eventLog.indexOf("prompt")).toBeGreaterThan(child.eventLog.lastIndexOf("mcpStatus"));
    expect(harness.warns.some((w) => w.includes("等待 MCP 工具就绪超过"))).toBe(false);
    expect(harness.infos.some((i) => i.includes("figma=disconnected") && i.includes("spawn ENOENT"))).toBe(true);
  }, 30000);

  it("connected 但 toolCount=0 不算就绪：超时后照常发 prompt，日志列出未就绪 server 明细", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        client.mcpStatusStates = ["not_started"];
        client.mcpStatusServers = {
          // 握手完成但 tools/list 尚未返回工具：不算就绪。
          "broker-a": { status: "connected", toolCount: 0, promptCount: 0, tools: [], prompts: [] },
        };
      },
    });
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpReadyTimeoutMs = 60;
    harness.manager.mcpPresessionTimeoutMs = 60;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");

    const child = harness.clients[0]!;
    expect(child.eventLog.filter((e) => e === "mcpStatus").length).toBeGreaterThan(1);
    expect(child.eventLog).toContain("prompt");
    expect(child.prompts).toHaveLength(1);
    const timeoutWarn = harness.warns.find((w) => w.includes("等待 MCP 工具就绪超过"));
    expect(timeoutWarn).toBeDefined();
    expect(timeoutWarn).toContain("未就绪 server：[broker-a=connected(tools=0)]");
  }, 30000);

  // -------------------------------------------------------------------------
  // 会话工具集冻结修复（建会话前 MCP 发现门）
  // -------------------------------------------------------------------------
  it("建会话前轮询全局发现：未稳定时 newSession 不被调用，稳定后才建（且传空 sessionId）", async () => {
    const repo = makeRepo();
    let stable = false;
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        client.mcpStatusImpl = async () => ({
          available: true,
          discoveryState: stable ? "completed" : "in_progress",
          servers: {
            "broker-a": {
              status: stable ? "connected" : "connecting",
              toolCount: stable ? 8 : 0,
              promptCount: 0,
              tools: [],
              prompts: [],
            },
          },
        });
      },
    });
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpPresessionTimeoutMs = 3_000;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    // 主门至少轮询两次时，发现仍未稳定 —— 此刻绝不能已经建好会话（否则冻结）。
    await until(() => (harness.clients[0]?.mcpStatusSessionIds.length ?? 0) >= 2);
    expect(harness.clients[0]?.newSessionRequests).toHaveLength(0);
    // 建会话前查询必须传空 sessionId，命中 CLI 的全局发现状态。
    expect(harness.clients[0]?.mcpStatusSessionIds.slice(0, 2)).toEqual(["", ""]);
    stable = true;
    await until(() => harness.sessions[0]?.status === "completed");
    expect(harness.clients[0]?.newSessionRequests).toHaveLength(1);
    expect(harness.clients[0]?.promptSessionIds).toEqual([harness.clients[0]!.sessionIds[0]]);
  }, 30000);

  it("无任何 MCP server 配置时立即建会话，根本不查询 status", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo);
    harness.manager.spawn({ title: "无需 MCP", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    expect(harness.clients[0]?.newSessionRequests).toHaveLength(1);
    expect(harness.clients[0]?.mcpStatusSessionIds).toHaveLength(0);
    expect(harness.clients[0]?.eventLog).not.toContain("mcpStatus");
  }, 30000);

  it("建会话前查询超时：照常建会话并如实记录未稳定 server 明细", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        client.mcpStatusStates = ["in_progress"];
        client.mcpStatusServers = {
          "broker-a": { status: "connecting", toolCount: 0, promptCount: 0, tools: [], prompts: [] },
        };
      },
    });
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpReadyTimeoutMs = 40;
    harness.manager.mcpPresessionTimeoutMs = 40;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");
    expect(harness.clients[0]?.newSessionRequests).toHaveLength(1);
    expect(
      harness.warns.some(
        (w) =>
          w.includes("建会话前") &&
          w.includes("等待 MCP 工具就绪超过") &&
          w.includes("broker-a=connecting(tools=0)"),
      ),
    ).toBe(true);
  }, 30000);

  it("建会话前 status 不可用：建会话→等到稳定→重建一次，首轮 prompt 只用新会话", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        let call = 0;
        client.mcpStatusImpl = async () => {
          call += 1;
          // 第一次（建会话前）不可用 —— 模拟旧版 CLI / 环境不支持无 session 查询。
          if (call === 1) throw new Error("method not found: _iflow/mcp/status (no session)");
          return {
            available: true,
            discoveryState: "completed",
            servers: {
              "broker-a": { status: "connected", toolCount: 8, promptCount: 0, tools: [], prompts: [] },
            },
          };
        };
      },
    });
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpPresessionTimeoutMs = 500;
    harness.manager.mcpReadyTimeoutMs = 500;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");

    const child = harness.clients[0]!;
    expect(child.newSessionRequests).toHaveLength(2);
    expect(child.sessionIds).toHaveLength(2);
    // 首轮 prompt 必须用重建后的新会话，且不是原始冻结会话。
    expect(child.promptSessionIds).toEqual([child.sessionIds[1]]);
    expect(child.promptSessionIds[0]).not.toBe(child.sessionIds[0]);
    expect(harness.warns.some((w) => w.includes("查询 MCP 就绪状态失败"))).toBe(true);
    expect(harness.infos.some((i) => i.includes("已在工具就绪后重建会话"))).toBe(true);
  }, 30000);

  it("建会话前 status 不可用且后置门也超时：不重建，仍照常发 prompt", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        let call = 0;
        client.mcpStatusImpl = async () => {
          call += 1;
          if (call === 1) throw new Error("method not found");
          return {
            available: true,
            discoveryState: "in_progress",
            servers: {
              "broker-a": { status: "connecting", toolCount: 0, promptCount: 0, tools: [], prompts: [] },
            },
          };
        };
      },
    });
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpPresessionTimeoutMs = 40;
    harness.manager.mcpReadyTimeoutMs = 40;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");

    const child = harness.clients[0]!;
    // 后置门没有观察到「稳定」，没有证据表明会话被冻结，因此不重建。
    expect(child.newSessionRequests).toHaveLength(1);
    expect(child.promptSessionIds).toEqual([child.sessionIds[0]]);
    expect(harness.sessions[0]?.status).toBe("completed");
  }, 30000);

  it("建会话前超时：建会话→后置门观察到 settled→重建一次，首轮 prompt 只用新会话", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        client.mcpStatusImpl = async () => {
          // 建会话前 tools/list 还没挂上 → 前置门等满超时；建会话后才稳定。
          const stable = client.sessionIds.length > 0;
          return {
            available: true,
            discoveryState: stable ? "completed" : "in_progress",
            servers: {
              "broker-a": {
                status: stable ? "connected" : "connecting",
                toolCount: stable ? 8 : 0,
                promptCount: 0,
                tools: [],
                prompts: [],
              },
            },
          };
        };
      },
    });
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpPresessionTimeoutMs = 40;
    harness.manager.mcpReadyTimeoutMs = 500;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");

    const child = harness.clients[0]!;
    // 前置门超时仍建会话；后置门等到稳定后重建，setMode/setModel/prompt 全用新会话。
    expect(child.newSessionRequests).toHaveLength(2);
    expect(child.sessionIds).toHaveLength(2);
    expect(child.promptSessionIds).toEqual([child.sessionIds[1]]);
    expect(child.promptSessionIds[0]).not.toBe(child.sessionIds[0]);
    // 事件顺序：前置门 mcpStatus → 建会话 → 后置门 mcpStatus → 重建 → prompt。
    expect(child.eventLog.filter((e) => e === "mcpStatus").length).toBeGreaterThanOrEqual(2);
    expect(child.eventLog.indexOf("prompt")).toBeGreaterThan(child.eventLog.lastIndexOf("mcpStatus"));
    // 建会话前查询传空 sessionId，后置门查询传首次（冻结）会话 id。
    expect(child.mcpStatusSessionIds[0]).toBe("");
    expect(child.mcpStatusSessionIds[child.mcpStatusSessionIds.length - 1]).toBe(child.sessionIds[0]);
    // 日志如实区分「前置门超时」与「重建」，不再假装已就绪。
    expect(
      harness.warns.some(
        (w) => w.includes("建会话前") && w.includes("等待 MCP 工具就绪超过"),
      ),
    ).toBe(true);
    expect(
      harness.infos.some(
        (i) => i.includes("建会话前等待 MCP 发现超时") && i.includes("已在工具就绪后重建会话"),
      ),
    ).toBe(true);
  }, 30000);

  it("建会话前超时且后置门也超时：不重建，照常发 prompt 并记录未就绪明细", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        client.mcpStatusImpl = async () => ({
          available: true,
          discoveryState: "in_progress",
          servers: {
            "broker-a": { status: "connecting", toolCount: 0, promptCount: 0, tools: [], prompts: [] },
          },
        });
      },
    });
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpPresessionTimeoutMs = 40;
    harness.manager.mcpReadyTimeoutMs = 40;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");

    const child = harness.clients[0]!;
    // 后置门没观察到 settled，没有证据表明会话被冻结 → 不重建、照常派发。
    expect(child.newSessionRequests).toHaveLength(1);
    expect(child.promptSessionIds).toEqual([child.sessionIds[0]]);
    expect(harness.sessions[0]?.status).toBe("completed");
    // 两道门都超时，各自记一条含未就绪 server 明细的降级日志。
    expect(
      harness.warns.filter(
        (w) => w.includes("等待 MCP 工具就绪超过") && w.includes("broker-a=connecting(tools=0)"),
      ).length,
    ).toBeGreaterThanOrEqual(2);
    expect(harness.infos.some((i) => i.includes("已在工具就绪后重建会话"))).toBe(false);
  }, 30000);

  it("discoveryState 缺失/unknown 但 server 未 settled（或 servers 为空）时不得提前放行", async () => {
    const infos: string[] = [];
    const warns: string[] = [];
    const log = {
      info: (message: string) => infos.push(message),
      warn: (message: string) => warns.push(message),
      error: () => {},
    } as never;
    const cases: Array<{ state?: string; servers: Record<string, unknown> }> = [
      {
        state: undefined,
        servers: {
          "broker-a": { status: "connecting", toolCount: 0, promptCount: 0, tools: [], prompts: [] },
        },
      },
      {
        state: "unknown",
        servers: {
          "broker-a": { status: "connected", toolCount: 0, promptCount: 0, tools: [], prompts: [] },
        },
      },
      // 状态报告存在但 servers 为空，与「已注入 server」矛盾 → 未稳定。
      { state: undefined, servers: {} },
    ];
    for (const { state, servers } of cases) {
      const result = await waitForChildMcpReady({
        client: {
          mcpStatus: async () => ({ available: true, discoveryState: state, servers }),
        } as never,
        sessionId: "s-1",
        timeoutMs: 40,
        pollMs: 5,
        log,
        label: "child-1",
        expectServers: true,
      });
      expect(result.outcome).toBe("timeout");
    }
    expect(warns.some((w) => w.includes("等待 MCP 工具就绪超过"))).toBe(true);
    expect(infos.some((i) => i.includes("未拿到有效 discoveryState（undefined）"))).toBe(true);
    expect(infos.some((i) => i.includes("未拿到有效 discoveryState（unknown）"))).toBe(true);
  }, 30000);

  it("建会话前 discoveryState 缺失且 servers 为空：超时后由后置门 settled 触发重建兜底", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        client.mcpStatusImpl = async () => {
          // 建会话前：状态缺失 + servers 空（与已注入 server 矛盾）→ 不得放行。
          if (client.sessionIds.length === 0) {
            return { available: true, discoveryState: undefined, servers: {} };
          }
          // 建会话后：工具已挂上，后置门观察到稳定 → 重建。
          return {
            available: true,
            discoveryState: undefined,
            servers: {
              "broker-a": { status: "connected", toolCount: 8, promptCount: 0, tools: [], prompts: [] },
            },
          };
        };
      },
    });
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpPresessionTimeoutMs = 40;
    harness.manager.mcpReadyTimeoutMs = 500;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");

    const child = harness.clients[0]!;
    expect(child.newSessionRequests).toHaveLength(2);
    expect(child.promptSessionIds).toEqual([child.sessionIds[1]]);
    expect(harness.infos.some((i) => i.includes("已在工具就绪后重建会话"))).toBe(true);
  }, 30000);

  it("无 server 配置（expectServers=false）时 discoveryState 缺失也立即就绪，行为不变", async () => {
    const warns: string[] = [];
    const log = {
      info: () => {},
      warn: (message: string) => warns.push(message),
      error: () => {},
    } as never;
    let calls = 0;
    const result = await waitForChildMcpReady({
      client: {
        mcpStatus: async () => {
          calls += 1;
          return { available: true, discoveryState: undefined, servers: {} };
        },
      } as never,
      sessionId: "",
      timeoutMs: 200,
      pollMs: 5,
      log,
      label: "child-no-servers",
    });
    expect(result.outcome).toBe("settled");
    expect(calls).toBe(1);
    expect(warns.some((w) => w.includes("等待 MCP 工具就绪超过"))).toBe(false);
  }, 30000);

  it("前置门正常 settled：只建一次会话，不重建，prompt 用首次会话（行为不变）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      configureClient: (client) => {
        client.mcpStatusImpl = async () => ({
          available: true,
          discoveryState: "completed",
          servers: {
            "broker-a": { status: "connected", toolCount: 8, promptCount: 0, tools: [], prompts: [] },
          },
        });
      },
    });
    harness.manager.mcpReadyPollMs = 5;
    harness.manager.mcpPresessionTimeoutMs = 500;
    harness.manager.mcpReadyTimeoutMs = 500;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");

    const child = harness.clients[0]!;
    expect(child.newSessionRequests).toHaveLength(1);
    expect(child.promptSessionIds).toEqual([child.sessionIds[0]]);
    expect(child.eventLog.filter((e) => e === "mcpStatus")).toHaveLength(2);
    expect(harness.infos.some((i) => i.includes("已在工具就绪后重建会话"))).toBe(false);
    expect(harness.warns.some((w) => w.includes("等待 MCP 工具就绪超过"))).toBe(false);
  }, 30000);

  it("discoveryState 缺失/unknown 兼容视为就绪，并各记一条说明日志", async () => {
    const warns: string[] = [];
    const infos: string[] = [];
    const log = {
      info: (message: string) => infos.push(message),
      warn: (message: string) => warns.push(message),
      error: () => {},
    } as never;
    for (const state of [undefined, "unknown"]) {
      await waitForChildMcpReady({
        client: {
          mcpStatus: async () => ({ available: true, discoveryState: state, servers: {} }),
        } as never,
        sessionId: "s-1",
        timeoutMs: 200,
        pollMs: 5,
        log,
        label: "child-1",
      });
    }
    expect(warns.some((w) => w.includes("等待 MCP 工具就绪超过"))).toBe(false);
    expect(infos.some((i) => i.includes("未拿到有效 discoveryState（undefined）"))).toBe(true);
    expect(infos.some((i) => i.includes("未拿到有效 discoveryState（unknown）"))).toBe(true);
  }, 30000);

  it("派发前 await 宿主 broker 预热；session/new 携带非空 mcpServers", async () => {
    const repo = makeRepo();
    const gateState: { release?: () => void } = {};
    const gate = new Promise<void>((resolve) => { gateState.release = resolve; });
    let readyResolved = false;
    let createdAfterReady = false;
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      mcpReady: async () => {
        await gate;
        readyResolved = true;
      },
      configureClient: (client) => {
        createdAfterReady = readyResolved;
        client.mcpStatusStates = ["completed"];
      },
    });
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    // 预热未结束前不得建 client（这才是「派发前等待」的可观察证据）。
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(harness.clients).toHaveLength(0);
    gateState.release?.();
    await until(() => harness.sessions[0]?.status === "completed");
    expect(createdAfterReady).toBe(true);

    const request = harness.clients[0]?.newSessionRequests[0] as
      | { mcpServers?: { name: string }[] }
      | undefined;
    expect(request?.mcpServers?.map((server) => server.name)).toEqual(["broker-a"]);
  }, 30000);

  it("宿主 broker 就绪超时仍继续派发并记日志（不卡死子会话）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual", "main-1", DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS, {
      childMcpServers: () => [
        { name: "broker-a", type: "http", url: "http://127.0.0.1:1/mcp" } satisfies McpServer,
      ],
      // 永不 settle —— 逼出总闸超时降级路径。
      mcpReady: () => new Promise<void>(() => {}),
    });
    harness.manager.mcpBrokerReadyTimeoutMs = 40;
    harness.manager.spawn({ title: "用 MCP", task: "调用 broker 工具" });
    await until(() => harness.sessions[0]?.status === "completed");
    expect(harness.clients).toHaveLength(1);
    expect(
      harness.warns.some((w) => w.includes("等待宿主 MCP 预热超过") && w.includes("照常派发")),
    ).toBe(true);
  }, 30000);

  it("MCP 就绪预算常量已上调：建会话前 30s、首轮 20s、broker 每-server 30s、宿主总闸 30s", () => {
    expect(SUPER_MCP_PRESESSION_TIMEOUT_MS).toBe(30_000);
    expect(SUPER_MCP_READY_TIMEOUT_MS).toBe(20_000);
    expect(DEFAULT_PREWARM_SERVER_TIMEOUT_MS).toBe(30_000);
    expect(SUPER_MCP_BROKER_READY_TIMEOUT_MS).toBe(30_000);
  });

  it("宿主 awaitMcpReady 注入短超时：记录「预热超过 N ms」并照常返回（不真等 30s）", async () => {
    const warns: string[] = [];
    const deps = {
      currentMainSessionId: () => "main",
      isDisposed: () => false,
      getServices: () => ({ workspaceRoot: null }),
      log: {
        info: () => {},
        warn: (message: string) => warns.push(message),
        error: () => {},
      },
    } as unknown as SuperAgentHostCallbacks;
    const host = new SuperAgentHost(deps);
    // 注入永不 settle 的 broker，逼出总闸超时路径（不必真等 30s）。
    host.mcpBroker = { ready: () => new Promise<never>(() => {}) } as never;
    const started = Date.now();
    await host.awaitMcpReady(40);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(
      warns.some((w) => w.includes("MCP broker 预热超过 40ms，照常派发子会话")),
    ).toBe(true);
  });

  it("超流体被推到 yolo 模式（刻意完全自主，不因审批往返停顿）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "running");
    expect(harness.clients[0]?.modes).toEqual(["yolo"]);
  }, 30000);

  it("审批请求由宿主直接放行，不产生待办、不打扰主会话", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "running");
    const reportsBefore = harness.reports.length;

    const response = (await harness.clients[0]!.callbacks.onRequestPermission?.({
      sessionId: "sub-1",
      toolCall: { toolCallId: "t1", toolName: "write_file", title: "写入 a.txt" },
      options: [
        { optionId: "allow", name: "允许", kind: "allow_once" },
        { optionId: "always", name: "始终允许", kind: "allow_always" },
        { optionId: "deny", name: "拒绝", kind: "reject_once" },
      ],
    } as never)) as { outcome: { outcome: string; optionId?: string } };

    // 非 shell 工具选 allow_always：同一个子会话后续不该再问。
    expect(response.outcome).toEqual({ outcome: "selected", optionId: "always" });
    expect(harness.sessions[0]?.status).toBe("running");
    expect(harness.sessions[0]?.pending).toBeUndefined();
    expect(harness.reports.length).toBe(reportsBefore);
  }, 30000);

  it("兜底路径：shell 审批回 allow_once（allow_always 会让后续命令绕过护栏）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "running");

    const response = (await harness.clients[0]!.callbacks.onRequestPermission?.({
      sessionId: "sub-1",
      toolCall: {
        toolCallId: "t2",
        toolName: "run_shell_command",
        kind: "execute",
        title: "npm test",
        args: { command: "npm test" },
      },
      options: [
        { optionId: "allow", name: "允许", kind: "allow_once" },
        { optionId: "always", name: "始终允许", kind: "allow_always" },
        { optionId: "deny", name: "拒绝", kind: "reject_once" },
      ],
    } as never)) as { outcome: { outcome: string; optionId?: string } };

    expect(response.outcome).toEqual({ outcome: "selected", optionId: "allow" });
  }, 30000);

  it("兜底路径：命中依赖护栏的 shell 命令被拒绝，超流体继续跑、不产生待办", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "running");
    const reportsBefore = harness.reports.length;

    const response = (await harness.clients[0]!.callbacks.onRequestPermission?.({
      sessionId: "sub-1",
      toolCall: {
        toolCallId: "t3",
        toolName: "run_shell_command",
        kind: "execute",
        title: `npm ci --prefix "${repo}"`,
        args: { command: `npm ci --prefix "${repo}"` },
      },
      options: [
        { optionId: "allow", name: "允许", kind: "allow_once" },
        { optionId: "always", name: "始终允许", kind: "allow_always" },
        { optionId: "deny", name: "拒绝", kind: "reject_once" },
      ],
    } as never)) as { outcome: { outcome: string; optionId?: string } };

    expect(response.outcome).toEqual({ outcome: "selected", optionId: "deny" });
    expect(harness.sessions[0]?.status).toBe("running");
    expect(harness.sessions[0]?.pending).toBeUndefined();
    expect(harness.reports.length).toBe(reportsBefore);
  }, 30000);

  it("计划退出也自动批准", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "running");
    const response = await harness.clients[0]!.callbacks.onExitPlanMode?.({
      sessionId: "sub-1",
      plan: "1. 改代码 2. 跑测试",
    } as never);
    expect(response).toEqual({ approved: true });
  }, 30000);

  it("超流体的提问落到它自己的 pending，用户应答后恢复", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "running");

    const questions: UserQuestion[] = [
      {
        header: "方案",
        question: "用哪个方案？",
        multiSelect: false,
        options: [
          { label: "A", description: "小改" },
          { label: "B", description: "大改" },
        ],
      },
    ];
    let answered: unknown = null;
    const pendingCall = harness.clients[0]!.callbacks.onUserQuestions?.({
      sessionId: "sub-1",
      questions,
    } as never).then((response) => {
      answered = response;
    });

    await until(() => harness.sessions[0]?.status === "awaiting_input");
    const session = harness.sessions[0]!;
    expect(session.pending?.kind).toBe("question");
    expect(session.pending?.questions).toEqual(questions);
    // 等待用户处理也要上报主会话。
    expect(harness.reports.at(-1)?.report.state).toBe("blocked");

    const answeredOk = harness.manager.respond(session.id, { answers: { 方案: "A" } });
    expect(answeredOk).toBe(true);
    await pendingCall;
    expect((answered as { answers: Record<string, string> }).answers).toEqual({ 方案: "A" });
    expect(harness.sessions[0]?.status).toBe("running");
    expect(harness.sessions[0]?.pending).toBeUndefined();
  }, 30000);

  it("超流体开始等你回答时通知一次 onNeedInput（宿主据此弹系统通知）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "running");
    expect(harness.needInputs).toHaveLength(0);

    const questions: UserQuestion[] = [
      { header: "方案", question: "用哪个方案？", multiSelect: false, options: [{ label: "A", description: "" }] },
    ];
    const pendingCall = harness.clients[0]!.callbacks.onUserQuestions?.({
      sessionId: "sub-1",
      questions,
    } as never);

    await until(() => harness.sessions[0]?.status === "awaiting_input");
    // 恰好一次，且带的是子会话记录（宿主用它取标题）。
    expect(harness.needInputs).toHaveLength(1);
    expect(harness.needInputs[0]?.title).toBe("改登录");
    expect(harness.needInputs[0]?.pending?.kind).toBe("question");

    // 应答后不再有第二次通知。
    harness.manager.respond(harness.sessions[0]!.id, { answers: { 方案: "A" } });
    await pendingCall;
    expect(harness.needInputs).toHaveLength(1);
  }, 30000);

  it("同一 pending 的重复 apply 不重复通知", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    const spawned = harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "running");

    const pendingCall = harness.clients[0]!.callbacks.onUserQuestions?.({
      sessionId: "sub-1",
      questions: [{ header: "方案", question: "用哪个方案？", multiSelect: false, options: [{ label: "A", description: "" }] }],
    } as never);
    await until(() => harness.sessions[0]?.status === "awaiting_input");
    expect(harness.needInputs).toHaveLength(1);

    // 同一个 pending 再 apply 一次（看板重放 / 迟到事件）：用户已经看到这条
    // 通知了，不该再被惊动。
    const pending = harness.sessions[0]!.pending!;
    (harness.manager as unknown as {
      apply: (id: string, event: { type: "needs_input"; pending: unknown; at: number }) => void;
    }).apply(spawned.id, { type: "needs_input", pending, at: Date.now() });
    expect(harness.needInputs).toHaveLength(1);

    harness.manager.respond(spawned.id, { answers: { 方案: "A" } });
    await pendingCall;
  }, 30000);

  it("恢复出来的历史超流体收到 needs_input 也不通知", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    harness.manager.restoreSessions("main-1", [
      {
        id: "super-old",
        title: "上次没跑完的活",
        task: "干活",
        status: "cancelled",
        restored: true,
        isolation: { kind: "git_worktree", path: "/tmp/wt-old", branch: "iflow/super/old" },
        mainSessionId: "main-1",
        createdAt: 100,
        updatedAt: 200,
        reports: [],
      },
    ]);

    (harness.manager as unknown as {
      apply: (id: string, event: { type: "needs_input"; pending: unknown; at: number }) => void;
    }).apply("super-old", {
      type: "needs_input",
      pending: { kind: "question", requestId: "q1", questions: [], deadline: 0, timeoutMs: 0 },
      at: Date.now(),
    });

    // 历史子会话没有进程，也不在看板上等你回答 —— 不该弹通知。
    expect(harness.needInputs).toHaveLength(0);
    expect(harness.manager.get("super-old")?.status).toBe("cancelled");
  }, 30000);

  it("任务说明连同工作目录一起交给超流体", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo);
    harness.manager.spawn({ title: "改登录", task: "修好 src/auth.ts" });
    await until(() => harness.sessions[0]?.status === "completed");
    const prompt = harness.clients[0]?.prompts[0] ?? "";
    expect(prompt).toContain("修好 src/auth.ts");
    expect(prompt).toContain(harness.sessions[0]?.isolation.path ?? "X");
    // 提示词本身是英文（子会话跑同一份英文系统提示）。
    expect(prompt).toContain("tool calls are never reviewed or approved");
  }, 30000);

  it("超流体的实时操作（思考/工具/正文）进入自己的转录并增量推送，委派提示词不出现", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    const session = harness.manager.spawn({ title: "改登录", task: "修好 src/auth.ts" });
    await until(() => harness.sessions[0]?.status === "running");
    // Wait until `client.prompt` was actually called, so the injections below
    // land after the setMode/setModel awaits in prepare.
    await until(() => (harness.clients[0]?.prompts.length ?? 0) === 1);

    const cb = harness.clients[0]!.callbacks;
    cb.onSessionUpdate?.({
      sessionId: "sub",
      update: { sessionUpdate: "agent_thought_chunk", content: { type: "text", text: "先看代码" } },
    } as never);
    cb.onSessionUpdate?.({
      sessionId: "sub",
      update: {
        sessionUpdate: "tool_call_update",
        toolCallId: "t1",
        toolName: "read_file",
        title: "读取 src/auth.ts",
        kind: "read",
        status: "in_progress",
        content: [],
        locations: [],
        args: { path: "src/auth.ts" },
      },
    } as never);
    cb.onSessionUpdate?.({
      sessionId: "sub",
      update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "改好了" } },
    } as never);

    await until(() => harness.manager.transcriptBlocks(session.id).length >= 3);
    const blocks = harness.manager.transcriptBlocks(session.id);
    // 委派提示词不写进转录（「查看实时操作」只展示子会话自己的动作）。
    expect(blocks.map((b) => b.kind)).toEqual(["thought", "tool", "text"]);
    expect(blocks.every((b) => b.kind !== "user")).toBe(true);
    if (blocks[1]?.kind === "tool") expect(blocks[1].toolName).toBe("read_file");
    if (blocks[2]?.kind === "text") expect(blocks[2].text).toBe("改好了");

    // 节流推送（~120ms）真正到达后再断言。
    await until(() => harness.transcripts.length > 0);
    // 首次推送从 0 开始且不带头部的用户块，详情打开即渲染子会话动作。
    expect(harness.transcripts[0]?.from).toBe(0);
    expect(harness.transcripts[0]?.blocks[0]?.kind).toBe("thought");
  }, 30000);

  it("非 git 仓库降级为目录隔离并如实标注", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "iflow-nogit-"));
    roots.push(dir);
    const harness = makeManager(dir);
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    const session = harness.sessions[0];
    expect(session?.isolation.kind).toBe("directory");
    expect(session?.isolation.note).toBeTruthy();
    expect(session?.status).toBe("completed");
    // 目录隔离没有分支，自然也不会有集成结果。
    expect(session?.integration).toBeUndefined();
  }, 30000);

  it("超流体完成后上报主会话（ready），中间进展不上报", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo);
    harness.manager.spawn({ title: "改登录", task: "干活" });
    // 完成上报发生在自动集成之后，等状态会抢跑。
    await until(() => harness.reports.length > 0);
    expect(harness.sessions[0]?.status).toBe("completed");
    const states = harness.reports.map((r) => r.report.state);
    expect(states).toContain("ready");
    expect(states).not.toContain("progress");
  }, 30000);

  it("超流体失败时上报 failed 并记录原因", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "throw");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "failed");
    expect(harness.sessions[0]?.status).toBe("failed");
    expect(harness.reports.at(-1)?.report.state).toBe("failed");
  }, 30000);

  it("JSON-RPC 普通对象失败时给出可读原因，而不是 [object Object]", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "throw-object");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "failed");
    const error = harness.sessions[0]?.error ?? "";
    expect(error).toContain("内核拒绝了这次请求");
    expect(error).not.toContain("[object Object]");
    expect(harness.reports.at(-1)?.report.summary).toContain("内核拒绝了这次请求");
  }, 30000);

  it("中断超流体 → cancelled 并终止进程（内核退出不算失败）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    const session = harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "running");
    await harness.manager.cancel(session.id);
    expect(harness.sessions[0]?.status).toBe("cancelled");
    expect(harness.clients[0]?.disposed).toBe(true);
    // 终止进程会触发 onExit —— 它不能被记成内核异常退出，也不能上报失败。
    expect(harness.sessions[0]?.error).toBeUndefined();
    expect(harness.reports.filter((entry) => entry.report.state === "failed")).toHaveLength(0);
  }, 30000);

  it("中断已终态的超流体是幂等重复（不算未生效）；目标不存在才是不生效", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    const session = harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "running");
    // 第一次：真的中断了一个在跑的子会话。
    const first = await harness.manager.cancel(session.id);
    expect(first).toEqual({ ok: true, reason: "cancelled", status: "cancelled" });
    // 第二次：目标已经是终态 —— 幂等重复，意图（「别再跑了」）已经达成，
    // **不是**「未生效」（报成未生效会让主会话重复发同一个动作）。
    const second = await harness.manager.cancel(session.id);
    expect(second.ok).toBe(true);
    expect(second.reason).toBe("already-terminal");
    // 目标根本不存在：这才是真的没生效。
    const missing = await harness.manager.cancel("super-does-not-exist");
    expect(missing).toEqual({ ok: false, reason: "not-found" });
  }, 30000);

  it("中断已归档的历史超流体：按幂等已终态回报，不误报 not-found", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    harness.manager.restoreSessions("main-1", [
      {
        id: "super-archived",
        title: "上次运行的活",
        task: "干活",
        status: "cancelled",
        restored: true,
        isolation: { kind: "git_worktree", path: "/tmp/wt-old", branch: "iflow/super/old" },
        mainSessionId: "main-1",
        createdAt: 100,
        updatedAt: 200,
        reports: [],
      },
    ]);
    // 归档记录进程早已退出：中断意图天然达成，不该报成「找不到」让用户
    // 以为主会话又抄错了一个 id。
    const outcome = await harness.manager.cancel("super-archived");
    expect(outcome.ok).toBe(true);
    expect(outcome.reason).toBe("already-terminal");
  }, 30000);

  it("并发超出的派发进排队，槽位空出后自动开跑", async () => {
    const repo = makeRepo();
    const limit = 2;
    const harness = makeManager(repo, "hang", "merge", "main-1", limit);
    const ids: string[] = [];
    for (let i = 0; i < limit + 2; i++) {
      ids.push(harness.manager.spawn({ title: `任务 ${i}`, task: "干活" }).id);
    }
    await until(() => harness.clients.length >= limit);
    const queued = harness.sessions.filter((s) => s.queued);
    expect(queued.length).toBe(2);
    expect(harness.clients.length).toBe(limit);

    // 腾出一个槽位 → 排队的那个自动开跑。
    await harness.manager.cancel(ids[0]!);
    await until(() => harness.clients.length === limit + 1);
    expect(harness.clients.length).toBe(limit + 1);
    expect(harness.sessions.filter((s) => s.queued).length).toBe(1);
  }, 30000);

  it("上限 10 时第 11 个派发排队，槽位空出后自动开跑", async () => {
    // 用户把 iflow.superAgent.maxConcurrent 设为 10（2026-11-15 实测场景）：
    // 宿主不能把派发截断到 4，第 11 个任务只是 FIFO 排队，不拒绝也不丢。
    const repo = makeRepo();
    const limit = 10;
    const harness = makeManager(repo, "hang", "merge", "main-1", limit);
    const ids: string[] = [];
    for (let i = 0; i < limit + 1; i++) {
      ids.push(harness.manager.spawn({ title: `任务 ${i}`, task: "干活" }).id);
    }
    await until(() => harness.clients.length >= limit);
    expect(harness.clients.length).toBe(limit);
    expect(harness.sessions.filter((s) => s.queued).length).toBe(1);

    // 腾出一个槽位 → 第 11 个自动开跑。
    await harness.manager.cancel(ids[0]!);
    await until(() => harness.clients.length === limit + 1);
    expect(harness.clients.length).toBe(limit + 1);
    expect(harness.sessions.filter((s) => s.queued).length).toBe(0);
  }, 30000);

  it("面板关闭时终止全部子进程，但保留 worktree", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "running");
    const kept = await harness.manager.dispose();
    expect(harness.clients[0]?.disposed).toBe(true);
    expect(kept).toHaveLength(1);
    expect(path.resolve(kept[0]?.path ?? "").startsWith(path.resolve(superWorktreeRoot(repo)))).toBe(true);
    // worktree 还在 —— 用户可能还没合并里面的工作。
    expect(existsSync(kept[0]?.path ?? "")).toBe(true);
  }, 30000);

  it("清理超流体时保留有未合并提交的分支", async () => {
    const repo = makeRepo();
    // manual 模式：不做自动集成。keepWorktree=true 让工作目录活到测试自己
    // 往里提交为止（默认已完成即回收目录、只保留分支，本用例要验的是清理
    // 路径对未合并分支的处理）。
    const harness = makeManager(
      repo,
      "complete",
      "manual",
      "main-1",
      DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS,
      { keepWorktree: true },
    );
    const session = harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    // 宿主在 completed 之后还会检查一次 worktree 并可能代提交（`git add -A`）；
    // 等它上报完成再动 worktree，否则两个 git 进程会撞 index.lock。
    await until(() => harness.reports.length > 0);
    // 在 worktree 里提交一次 → 分支上有未合并提交。
    const wt = harness.sessions[0]?.isolation.path!;
    writeFileSync(path.join(wt, "b.txt"), "work\n", "utf8");
    git(wt, "add", "-A");
    git(wt, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child");

    const result = await harness.manager.cleanup(session.id);
    expect(result.branchKept).toBe(true);
    expect(result.reason).toContain("未合并");
    expect(existsSync(wt)).toBe(false);
  }, 30000);

  it("结算 token 用量、预估成本与模型，并留下实时进度", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "usage");
    harness.manager.spawn({ title: "检查配置", task: "看看设置文件" });
    await until(() => harness.sessions[0]?.status === "completed");
    await until(() => harness.sessions[0]?.tokens !== undefined);

    const session = harness.sessions[0]!;
    expect(session.model).toBe("test-model");
    expect(session.progress).toContain("正在检查配置文件");

    const usage = session.tokens!;
    expect(usage.input).toBe(1_234);
    expect(usage.authoritative).toBe(true);
    expect(usage.cachedRead).toBe(12);
    // The reported completion (56) is larger than the tiny text estimate.
    expect(usage.output).toBeGreaterThanOrEqual(56);
    expect(usage.estimatedCost).toBeCloseTo(
      (usage.input / 1_000_000) * 1 + (usage.output / 1_000_000) * 2,
      10,
    );
  }, 30000);

  it("子会话 set_model 用超流体独立模型；任务级 profileId/modelId 透传到工厂", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "usage", "manual", "main-1", undefined, {
      // 宿主接线：模型来自超流体自己的解析链（而不是 currentModel）。
      spawnModel: async () => "super-independent-model",
    });
    harness.manager.spawn({
      title: "独立网关任务",
      task: "用超流体自己的模型干活",
      profileId: "task-prof",
      modelId: "task-model",
    });
    await until(() => harness.sessions[0]?.status === "completed");

    // set_model 用的是超流体独立模型，不是主会话的 "test-model"。
    expect(harness.clients[0]?.setModels).toEqual(["super-independent-model"]);
    expect(harness.sessions[0]?.model).toBe("super-independent-model");
    // 任务级覆盖（单次任务临时指定）穿过了派发链路，交给宿主解析。
    expect(harness.clientParams[0]).toEqual({ profileId: "task-prof", modelId: "task-model" });
  }, 30000);

  it("spawnModel 解析不出模型（null）时回落到主会话当前模型，不推空模型", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "usage", "manual", "main-1", undefined, {
      spawnModel: async () => null,
    });
    harness.manager.spawn({ title: "无模型可解析", task: "照常干活" });
    await until(() => harness.sessions[0]?.status === "completed");

    expect(harness.clients[0]?.setModels).toEqual(["test-model"]);
    expect(harness.sessions[0]?.model).toBe("test-model");
  }, 30000);

  it("spawnProfile 解析出具名 Profile 时回填 profileId（与 model 成对，供看板展示）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "usage", "manual", "main-1", undefined, {
      spawnModel: async () => "super-independent-model",
      spawnProfile: async () => "super-gateway",
    });
    harness.manager.spawn({ title: "带 Profile 的任务", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");

    expect(harness.sessions[0]?.profileId).toBe("super-gateway");
    expect(harness.sessions[0]?.model).toBe("super-independent-model");
  }, 30000);

  it("spawnProfile 返回 null（解析不出具名 Profile / 零配置）时 profileId 保持 undefined", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "usage", "manual", "main-1", undefined, {
      spawnProfile: async () => null,
    });
    harness.manager.spawn({ title: "零配置任务", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");

    expect(harness.sessions[0]?.profileId).toBeUndefined();
    expect(harness.sessions[0]).not.toHaveProperty("profileId");
  }, 30000);

  it("中断也保留已产生的用量（输入标记为非权威）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang-text");
    const session = harness.manager.spawn({ title: "检查配置", task: "看看设置文件" });
    await until(() => harness.sessions[0]?.status === "running");

    await harness.manager.cancel(session.id);
    await until(() => harness.sessions[0]?.tokens !== undefined);

    const usage = harness.sessions[0]?.tokens!;
    expect(usage.authoritative).toBe(false);
    expect(usage.input).toBeGreaterThan(0);
    expect(usage.output).toBeGreaterThan(0);
    expect(harness.sessions[0]?.progress).toContain("已经写了一部分");
  }, 30000);
});

describe("super agent · 编排修复回归", () => {
  it("提问超时后 status 回 running、pending 清空（不再卡在 awaiting_input）", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const repo = makeRepo();
      const harness = makeManager(repo, "hang");
      const session = harness.manager.spawn({ title: "改登录", task: "干活" });
      await until(() => harness.sessions[0]?.status === "running");

      const questions: UserQuestion[] = [
        { header: "方案", question: "用哪个方案？", multiSelect: false, options: [{ label: "A", description: "" }] },
      ];
      let answered: unknown = null;
      const pendingCall = harness.clients[0]!.callbacks
        .onUserQuestions?.({ sessionId: "sub-1", questions } as never)
        ?.then((response) => {
          answered = response;
        });
      await until(() => harness.sessions[0]?.status === "awaiting_input");
      expect(harness.sessions[0]?.pending).toBeDefined();

      vi.advanceTimersByTime(SUPER_PENDING_TIMEOUT_MS);
      await pendingCall;

      expect(answered).toEqual({ answers: {} });
      expect(harness.sessions[0]?.status).toBe("running");
      expect(harness.sessions[0]?.pending).toBeUndefined();
      // resolver 已收口：超时后再应答返回 false。
      expect(harness.manager.respond(session.id, { answers: {} })).toBe(false);
      await harness.manager.cancel(session.id);
    } finally {
      vi.useRealTimers();
    }
  }, 30000);

  it("重叠提问：旧定时器不删新 resolver，respond 只认当前 pending 的 requestId", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    const session = harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "running");
    const cb = harness.clients[0]!.callbacks;

    // 先用真实定时器把准备阶段走完，再切到假定时器 —— 之后全部是同步断言，
    // 不依赖 until 的轮询定时器。
    vi.useFakeTimers();
    let answerB: unknown = null;
    try {
      const callA = cb.onUserQuestions?.({
        sessionId: "sub-1",
        questions: [{ header: "方案A", question: "A？", multiSelect: false, options: [{ label: "A", description: "" }] }],
      } as never);
      expect(harness.sessions[0]?.pending?.questions[0]?.header).toBe("方案A");

      // 让两次提问的 requestId 不同（它以 Date.now() 的 36 进制为尾缀）。
      vi.advanceTimersByTime(1000);

      const callB = cb.onUserQuestions?.({
        sessionId: "sub-1",
        questions: [{ header: "方案B", question: "B？", multiSelect: false, options: [{ label: "B" }] }],
      } as never)?.then((response) => {
        answerB = response;
      });
      const requestIdB = harness.sessions[0]!.pending!.requestId!;
      expect(harness.sessions[0]?.pending?.questions[0]?.header).toBe("方案B");

      // 只让 A 的定时器到点：A 在 t=0 挂、B 在 t=1000 挂，deadline 相差 1000ms。
      vi.advanceTimersByTime(SUPER_PENDING_TIMEOUT_MS - 1);

      // A 的旧定时器到点后，绝不能删掉 B 的 resolver 或复位 B 的 pending。
      expect(harness.sessions[0]?.pending?.requestId).toBe(requestIdB);
      expect(harness.sessions[0]?.status).toBe("awaiting_input");
      const resolvers = (harness.manager as unknown as {
        resolvers: Map<string, { requestId: string }>;
      }).resolvers;
      expect(resolvers.get(session.id)?.requestId).toBe(requestIdB);

      expect(harness.manager.respond(session.id, { answers: { 方案B: "B" } })).toBe(true);
      await callB;
      expect(answerB).toEqual({ answers: { 方案B: "B" } });
      void callA; // 旧尝试的 promise 不 resolve（随旧客户端 GC），断言不挂起即可。
    } finally {
      vi.useRealTimers();
    }
    await harness.manager.cancel(session.id);
  }, 30000);

  it("超过 5MB 的图片不内联为视觉块（避免撑爆 ACP 帧），但仍落盘给超流体", async () => {
    expect(MAX_INLINE_IMAGE_BYTES).toBe(5 * 1024 * 1024);
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    const data = Buffer.alloc(MAX_INLINE_IMAGE_BYTES + 1, 1).toString("base64");
    harness.manager.spawn({
      title: "大图",
      task: "看截图",
      attachments: [{ name: "big", data, mimeType: "image/png" }],
    });
    await until(() => (harness.clients[0]?.blocks.length ?? 0) > 0);

    const blocks = harness.clients[0]!.blocks[0]!;
    expect(blocks.filter((block) => block.type === "image")).toHaveLength(0);
    // 落盘副本仍出现在任务书里 —— 子会话可用图片工具读它。
    expect(harness.clients[0]!.prompts[0]).toContain("big.png");
    await harness.manager.cancel(harness.sessions[0]!.id);
  }, 30000);

  it("已合并分支的手动清理能删掉分支（不再被 baseRef..branch 误判未合并）", async () => {
    const repo = makeRepo();
    const baseRef = gitOut(repo, "rev-parse", "HEAD").trim();
    const branch = "iflow/super/merged-clean";
    const wt = path.join(repo, ".iflow", "super", "worktrees", "merged-clean");
    git(repo, "worktree", "add", "-b", branch, wt);
    writeFileSync(path.join(wt, "child.txt"), "child\n", "utf8");
    git(wt, "add", "-A");
    git(wt, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child");
    git(repo, "merge", "--no-ff", "--no-edit", branch);
    expect(gitOut(repo, "branch", "--list", branch).trim()).not.toBe("");

    const harness = makeManager(repo);
    harness.manager.restoreSessions("main-1", [
      {
        id: "super-merged-clean",
        title: "已合并",
        task: "干活",
        status: "completed",
        isolation: { kind: "git_worktree", path: wt, branch, baseRef },
        integration: { mode: "merge", state: "merged", at: Date.now() },
        mainSessionId: "main-1",
        createdAt: 1,
        updatedAt: 2,
        reports: [],
      },
    ]);

    const result = await harness.manager.cleanup("super-merged-clean");
    expect(result.ok).toBe(true);
    expect(result.branchKept).toBe(false);
    expect(existsSync(wt)).toBe(false);
    expect(gitOut(repo, "branch", "--list", branch).trim()).toBe("");
  }, 30000);

  it("集成抛异常时补写 failed+needsAction 结果，确保看板有去向且触发智能体合并", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "commit", "merge");
    const spy = vi
      .spyOn(
        harness.manager as unknown as {
          runIntegration: (id: string, attempt: number) => Promise<void>;
        },
        "runIntegration",
      )
      .mockRejectedValueOnce(new Error("integration exploded"));
    try {
      harness.manager.spawn({ title: "改登录", task: "干活" });
      // status 先变 completed，随后才跑 commitChildWork + integrate —— 等集成
      // 结果真正写回，别在竞态窗口里断言。
      await until(() => harness.sessions[0]?.integration !== undefined);

      const integration = harness.sessions[0]?.integration;
      expect(integration?.state).toBe("failed");
      expect(integration?.needsAction).toBe(true);
      expect(integration?.detail).toContain("integration exploded");
      expect(spy).toHaveBeenCalled();
      expect(harness.needMerges.length).toBeGreaterThan(0);
      expect(harness.needMerges[0]?.session.id).toBe(harness.sessions[0]?.id);
    } finally {
      spy.mockRestore();
    }
  }, 30000);
});
