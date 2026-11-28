import { describe, it, expect, afterAll, beforeAll, vi } from "vitest";

// 本文件跑真实 git（建仓 / worktree / 自动集成），在 CI runner 与全量并发下
// 单个用例可能跑十几秒。按文件放宽超时，不动全局 testTimeout。
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 });
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  SuperAgentManager,
} from "../src/panel/super-agent.js";
import {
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

beforeAll(() => {
  setSuperWorktreeRootForTests((repo) => path.join(testWorktreeRoot, superRepoKey(repo)));
});

function git(cwd: string, ...args: string[]): void {
  execFileSync("git", args, { cwd, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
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

describe("super agent · 并发额度按活着的 CLI 进程算", () => {
  it("回合已结束但进程还活着的超流体继续占着槽位（不超发）", async () => {
    const repo = makeRepo();
    // 上限 1。第一个子会话回合结束，但进程回收被挂住 —— 进程还活着。
    const harness = makeManager(repo, "commit-gated-dispose", "manual", "main-1", 1);
    harness.manager.spawn({ title: "第一个", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    // 回合结束 ≠ 进程结束：回收还挂着，进程仍然活着。
    await until(() => Boolean(harness.clients[0]?.releaseDispose));

    // 额度已经被第一个子会话占着 → 第二个只能排队，绝不能再起一个进程。
    const second = harness.manager.spawn({ title: "第二个", task: "干活" });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(harness.clients.length).toBe(1);
    expect(harness.sessions.find((s) => s.id === second.id)?.queued).toBe(true);

    // 第一个进程真的被回收之后，槽位才空出来。
    harness.clients[0]!.releaseDispose!();
    await until(() => harness.clients.length === 2);
    expect(harness.sessions.find((s) => s.id === second.id)?.queued).toBe(false);
  }, 30000);
});

describe("super agent · 清理的硬闸门", () => {
  it("运行中的超流体拒绝清理：不杀进程、不删目录、记录还在", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang");
    const spawned = harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "running");
    const worktree = harness.sessions[0]!.isolation.path;
    expect(existsSync(worktree)).toBe(true);

    const result = await harness.manager.cleanup(spawned.id);
    expect(result.ok).toBe(false);
    expect(result.reason).toContain("仍在运行");
    // 记录、目录、进程都原样 —— 「清理」绝不能代替「中断」。
    expect(harness.manager.get(spawned.id)).toBeDefined();
    expect(existsSync(worktree)).toBe(true);
    expect(harness.clients[0]?.disposed).toBe(false);

    await harness.manager.cancel(spawned.id);
    await harness.manager.dispose();
  }, 30000);

  it("工作目录有未提交改动时拒绝清理；处置掉改动后才放行", async () => {
    const repo = makeRepo();
    // manual + keepWorktree：完成后工作目录留在磁盘上，测试自己往里写脏文件。
    const harness = makeManager(
      repo,
      "complete",
      "manual",
      "main-1",
      DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS,
      { keepWorktree: true },
    );
    const spawned = harness.manager.spawn({ title: "改登录", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    // 宿主在 completed 之后还会跑一次 worktree 快照/代提交，等它收完再动。
    await until(() => harness.reports.length > 0);
    const worktree = harness.sessions[0]!.isolation.path;
    writeFileSync(path.join(worktree, "leftover.txt"), "keep me\n", "utf8");

    const refused = await harness.manager.cleanup(spawned.id);
    expect(refused.ok).toBe(false);
    expect(refused.reason).toContain("未提交");
    // 目录与那份改动都还在 —— 拒绝之后什么都没被删。
    expect(existsSync(worktree)).toBe(true);
    expect(readFileSync(path.join(worktree, "leftover.txt"), "utf8")).toBe("keep me\n");
    expect(harness.manager.get(spawned.id)).toBeDefined();

    // 把改动处置掉（提交）之后，清理才放行。
    git(worktree, "add", "-A");
    git(
      worktree,
      "-c",
      "user.name=test",
      "-c",
      "user.email=test@example.com",
      "commit",
      "-m",
      "keep leftover",
    );
    const cleaned = await harness.manager.cleanup(spawned.id);
    expect(cleaned.ok).toBe(true);
    expect(existsSync(worktree)).toBe(false);
  }, 30000);
});
