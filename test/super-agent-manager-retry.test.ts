import { describe, it, expect, afterAll, beforeAll, vi } from "vitest";

// 本文件跑真实 git（建仓 / worktree / 自动集成），在 CI runner 与全量并发下
// 单个用例可能跑十几秒。按文件放宽超时，不动全局 testTimeout。
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 });
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  SuperAgentManager,
} from "../src/panel/super-agent.js";
import {
  setSuperWorktreeRootForTests,
  superRepoKey,
  superWorktreeRoot,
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
    efficiencyMode?: "steady" | "turbo";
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

afterAll(() => {
  setSuperWorktreeRootForTests(null);
  for (const root of roots) rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  // worktree 临时根里的目录可能刚被 git / 子进程退出、句柄尚未释放，Windows 上
  // 会 EPERM；逐个尽力删，删不净的留给系统临时目录回收，不让 afterAll 变红。
  try {
    rmSync(testWorktreeRoot, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  } catch {
    // 残留不影响断言。
  }
});

describe("super agent · 意外中断后重试", () => {
  it("失败后可以重试，沿用原工作目录与分支，并保留上次的未提交改动", async () => {
    const repo = makeRepo();
    // keepWorktree=true：第二轮完成时宿主会代提交 partial.txt，默认回收会
    // 把目录删掉 —— 本用例要验的是重试复用现场，不是回收。
    const harness = makeManager(
      repo,
      ["throw", "complete"],
      "manual",
      "main-1",
      DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS,
      { keepWorktree: true },
    );
    const spawned = harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "failed");

    const first = harness.sessions[0]!;
    const originalPath = first.isolation.path;
    const originalBranch = first.isolation.branch;
    // 模拟中断前留下、尚未提交的工作。
    writeFileSync(path.join(originalPath, "partial.txt"), "half done\n", "utf8");

    expect(await harness.manager.retry(spawned.id)).toBe(true);
    await until(() => harness.sessions[0]?.status === "completed");

    const second = harness.sessions[0]!;
    expect(second.attempts).toBe(2);
    expect(second.error).toBeUndefined();
    expect(second.isolation.path).toBe(originalPath);
    expect(second.isolation.branch).toBe(originalBranch);
    // 重试起的是新进程，但工作目录还是同一个 —— 之前没提交的改动还在。
    expect(harness.clients).toHaveLength(2);
    expect(harness.clients[1]?.cwd).toBe(originalPath);
    expect(harness.clients[1]?.allowedRoots).toEqual([originalPath]);
    expect(existsSync(path.join(originalPath, "partial.txt"))).toBe(true);
    // 提示词明确这是重试，并带上上次的中断原因。
    const prompt = harness.clients[1]?.prompts[0] ?? "";
    expect(prompt).toContain("This is a retry (attempt 2)");
    expect(prompt).toContain("child exploded");
  }, 30000);

  it("被中断（cancelled）的超流体也可以重试", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, ["hang", "complete"], "manual");
    const spawned = harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "running");
    await harness.manager.cancel(spawned.id);
    await until(() => harness.sessions[0]?.status === "cancelled");

    expect(await harness.manager.retry(spawned.id)).toBe(true);
    await until(() => harness.sessions[0]?.status === "completed");
    expect(harness.sessions[0]?.attempts).toBe(2);
  }, 30000);

  it("已完成的超流体不能重试", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "manual");
    const spawned = harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");

    expect(await harness.manager.retry(spawned.id)).toBe(false);
    expect(harness.clients).toHaveLength(1);
    expect(harness.sessions[0]?.status).toBe("completed");
  }, 30000);

  it("工作目录已被删除时重试会新建隔离环境", async () => {
    const repo = makeRepo();
    // keepWorktree=true：本用例断言的是「新目录真的建出来了」，默认回收会
    // 在断言前把它删掉（竞态）。
    const harness = makeManager(
      repo,
      ["throw", "complete"],
      "manual",
      "main-1",
      DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS,
      { keepWorktree: true },
    );
    const spawned = harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "failed");
    const originalPath = harness.sessions[0]!.isolation.path;
    rmSync(originalPath, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });

    expect(await harness.manager.retry(spawned.id)).toBe(true);
    await until(() => harness.sessions[0]?.status === "completed");
    const second = harness.sessions[0]!;
    expect(second.isolation.path).toBeTruthy();
    expect(second.isolation.path).not.toBe(originalPath);
    expect(existsSync(second.isolation.path)).toBe(true);
  }, 30000);

  it("排队中的超流体被取消后不会再被启动", async () => {
    const repo = makeRepo();
    const limit = 2;
    const harness = makeManager(repo, "hang", "merge", "main-1", limit);
    const ids: string[] = [];
    for (let i = 0; i < limit + 1; i++) {
      ids.push(harness.manager.spawn({ title: `任务 ${i}`, task: "干活" }).id);
    }
    await until(() => harness.clients.length >= limit);
    const queued = harness.sessions.find((s) => s.queued);
    expect(queued).toBeDefined();
    await harness.manager.cancel(queued!.id);

    // 腾出槽位后，被取消的排队项不该再起一个新进程。
    await harness.manager.cancel(ids[0]!);
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(harness.clients.length).toBe(limit);
  }, 30000);

  it("上限 1 时第二个派发排队，第一个完成后才启动", async () => {
    const repo = makeRepo();
    // 第一个在 prompt 里挂住（releasePrompt 控制），否则它会瞬间完成，
    // 「第二个还在排队」的断言就会和完成事件赛跑。
    const harness = makeManager(repo, ["commit-a-gated", "complete"], "manual", "main-1", 1);
    const first = harness.manager.spawn({ title: "任务 1", task: "干活" });
    const second = harness.manager.spawn({ title: "任务 2", task: "干活" });
    // spawn 同步入队：第二个立刻处于排队态。
    expect(harness.sessions.find((s) => s.id === second.id)?.queued).toBe(true);

    // 第一个真正跑起来时，仍然只有一个进程 —— 第二个不能被提前启动。
    await until(() => Boolean(harness.clients[0]?.releasePrompt));
    expect(harness.sessions.find((s) => s.id === first.id)?.queued).toBe(false);
    expect(harness.sessions.find((s) => s.id === second.id)?.queued).toBe(true);
    expect(harness.clients.length).toBe(1);

    // 放行第一个 → 它完成腾出槽位，第二个才起跑。
    harness.clients[0]!.releasePrompt!();
    await until(() => harness.clients.length === 2);
    expect(harness.sessions.find((s) => s.id === second.id)?.queued).toBe(false);
    await until(() => harness.sessions.find((s) => s.id === second.id)?.status === "completed");
  }, 30000);
});

describe("super agent · 收尾守卫（用户中断后不许落改动）", () => {
  it("准备阶段被中断的超流体：不代提交、不自动合并，分支与工作目录保留", async () => {
    const repo = makeRepo();
    // gate-session：内核会话还没建好就挂起 —— 测试在这个窗口里中断它。
    const harness = makeManager(repo, "gate-session", "merge");
    const spawned = harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.clients.length === 1);
    // 还在准备阶段：子会话没拿到内核会话，也还没开始跑。
    expect(harness.sessions[0]?.status).toBe("preparing");

    await harness.manager.cancel(spawned.id);
    expect(harness.sessions[0]?.status).toBe("cancelled");

    // 放行内核会话：子会话会真的跑完并在自己的 worktree 里留下改动。
    harness.clients[0]!.releaseSession!();
    await until(() => harness.sessions[0]?.integration !== undefined);
    await until(() => harness.reports.length > 0);

    const session = harness.sessions[0]!;
    const branch = session.isolation.branch!;
    const worktree = session.isolation.path;

    // 改动确实被子会话写出来了（在它自己的 worktree 里）。
    expect(existsSync(path.join(worktree, "partial.txt"))).toBe(true);
    // 但**绝不能**进主分支 —— 用户喊停之后不许自动合并。
    expect(existsSync(path.join(repo, "partial.txt"))).toBe(false);
    // 也**绝不能**被宿主代提交 —— 分支上只有初始那一个提交。
    expect(gitOut(worktree, "rev-list", "--count", "HEAD").trim()).toBe("1");
    expect(gitOut(repo, "log", "--oneline", "master").includes("super-agent")).toBe(false);

    // 集成结果如实记成「已中断、改动保留在分支（未合并）」。
    expect(session.integration?.state).toBe("skipped");
    expect(session.integration?.detail).toContain("中断");
    expect(session.integration?.detail).toContain("未合并");
    expect(session.integration?.detail).toContain(branch);
    // 用户主动喊停 → 不该再自动请智能体去合并它。
    expect(session.integration?.needsAction).toBeFalsy();
    expect(harness.needMerges).toHaveLength(0);

    // 分支与工作目录都保留着（用户可能还想看看它改了什么）。
    expect(gitOut(repo, "branch", "--list", branch)).toContain(branch);
    expect(existsSync(worktree)).toBe(true);
    expect(session.isolation.released).toBeFalsy();
  }, 30000);

  it("中断后超流体仍跑完，也不会把它的改动带进主分支", async () => {
    const repo = makeRepo();
    // hang-text：子会话先吐一段文字再挂着；取消后内核仍会 resolve。
    const harness = makeManager(repo, "hang-text", "merge");
    const spawned = harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "running");
    await harness.manager.cancel(spawned.id);
    expect(harness.sessions[0]?.status).toBe("cancelled");

    await until(() => harness.sessions[0]?.integration !== undefined);
    const session = harness.sessions[0]!;
    // 中断 → 没有合并，也没有代提交。
    expect(session.integration?.state).not.toBe("merged");
    expect(existsSync(path.join(repo, "partial.txt"))).toBe(false);
  }, 30000);
});

describe("super agent · 准备阶段抛错也要回收并发槽位", () => {
  type Internals = { started: Set<string>; queue: unknown[] };

  it("隔离目录建不出来：会话记为失败，槽位归还给排队的那个", async () => {
    const repo = makeRepo();
    // 测试注入后 worktree 根落在 mkdtemp 临时目录下（superWorktreeRoot 的返回值）。
    // 把它占成普通文件 → createWorktree 的 mkdir 落成 ENOTDIR；退回主仓内目录
    // 隔离时又撞上被占住的 `.iflow`，prepare 抛错，会话如实记失败并归还槽位。
    const blockedRoot = superWorktreeRoot(repo);
    writeFileSync(blockedRoot, "not a directory\n", "utf8");
    roots.push(blockedRoot); // afterAll 一并清理这个临时文件
    writeFileSync(path.join(repo, ".iflow"), "not a directory\n", "utf8");
    const harness = makeManager(
      repo,
      "complete",
      "merge",
      "main-1",
      1, // 上限 1：第二个必须等第一个让出槽位
    );
    const first = harness.manager.spawn({ title: "第一个", task: "干活" });
    const second = harness.manager.spawn({ title: "第二个", task: "干活" });

    // 上限 1：第二个一开始是排队的。
    expect(harness.sessions.find((s) => s.id === second.id)?.queued).toBe(true);

    // 第一个在准备阶段抛错 → 如实记失败（不能卡在「准备中」）。
    await until(() => harness.sessions.find((s) => s.id === first.id)?.status === "failed");
    expect(harness.sessions.find((s) => s.id === first.id)?.error).toBeTruthy();

    // 槽位归还：排队的第二个被 pump 放出来，也在准备阶段失败。
    // 旧实现在这里会让槽位永远不回收（started 里留着一条「准备中」），
    // 第二个永远停在 queued。
    await until(() => harness.sessions.find((s) => s.id === second.id)?.status === "failed");
    const internals = harness.manager as unknown as Internals;
    // 状态翻转发生在 catch 里，槽位回收在 finally 里 —— 等它落定再断言。
    await until(() => internals.started.size === 0);
    expect(internals.queue).toHaveLength(0);

    await harness.manager.dispose();
  }, 60000);

  it("附件目录建不出来（stageSuperAttachments 抛错）：同样记失败并归还槽位", async () => {
    const repo = makeRepo();
    // 隔离环境能建出来（worktrees 目录可写），但附件目录的位置被一个文件占住。
    const superDir = path.join(repo, ".iflow", "super");
    mkdirSync(superDir, { recursive: true });
    writeFileSync(path.join(superDir, "attachments"), "not a directory\n", "utf8");
    const source = mkdtempSync(path.join(tmpdir(), "iflow-attachment-"));
    roots.push(source);
    const sourceFile = path.join(source, "note.txt");
    writeFileSync(sourceFile, "hello\n", "utf8");

    const harness = makeManager(repo, "complete", "merge", "main-1", 1);
    const first = harness.manager.spawn({
      title: "第一个",
      task: "干活",
      attachments: [{ name: "note.txt", path: sourceFile }],
    });
    const second = harness.manager.spawn({ title: "第二个", task: "干活" });

    await until(() => harness.sessions.find((s) => s.id === first.id)?.status === "failed");
    expect(harness.sessions.find((s) => s.id === first.id)?.error).toBeTruthy();
    // 槽位归还 → 排队的第二个被 pump 放出来（它没有附件，所以正常跑完）。
    // 旧实现里槽位不回收，第二个会永远停在排队 / 准备中。
    await until(() => {
      const status = harness.sessions.find((s) => s.id === second.id)?.status;
      return status === "completed" || status === "failed" || status === "cancelled";
    });
    const internals = harness.manager as unknown as Internals;
    // 状态先变，finally 里的槽位回收随后落定 —— 等它清零再断言。
    await until(() => internals.started.size === 0);
    expect(internals.queue).toHaveLength(0);

    await harness.manager.dispose();
  }, 60000);
});
