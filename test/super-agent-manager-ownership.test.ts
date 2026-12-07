import { describe, it, expect, afterAll, beforeAll, vi } from "vitest";

// 本文件跑真实 git（建仓 / worktree / 自动集成），在 CI runner 与全量并发下
// 单个用例可能跑十几秒。按文件放宽超时，不动全局 testTimeout。
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 });
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { removeTempDir } from "./helpers/temp-dir";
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
  // 临时树里的 git 子进程可能刚退出、句柄尚未释放（Windows 上 EPERM），
  // 统一走有界重试 + 只读位兜底；重试耗尽仍失败会如实抛错，不静默吞。
  for (const root of roots) await removeTempDir(root);
  await removeTempDir(testWorktreeRoot);
});

describe("super agent · 归属与归档", () => {
  it("派发的超流体归属当前主会话", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "merge", "main-7");
    harness.manager.spawn({ title: "改登录", task: "修好它" });
    await until(() => harness.sessions[0]?.status === "completed");

    expect(harness.sessions[0]?.mainSessionId).toBe("main-7");
    expect(harness.manager.archivableMainSessionIds()).toContain("main-7");
  }, 30000);

  // 汇报是投给**某个**主会话的：提示词里的 pendingCount（「还有 N 个在跑」）
  // 必须只数同一归属下的子会话 —— 混进别人家的孩子，模型会以为自己也该
  // 等那些不存在于它上下文里的孩子。
  it("汇报提示词里的 pendingCount 只算同一归属主会话的超流体", async () => {
    const repo = makeRepo();
    let owner: string | null = "main-A";
    // 三个孩子：A 的一个跑完、A 的一个还在跑、B 的一个还在跑。
    // manual 集成：不跑自动合并（那条路会在临时仓里做 git merge，Windows 上
    // 清理临时目录时可能撞上还在跑的 git 进程）。
    const harness = makeManager(repo, ["complete", "hang", "hang"], "manual", () => owner);

    harness.manager.spawn({ title: "A 的活儿", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");
    // 终态子会话现在按归属主会话分区：切到 B 后 A 的已完成任务不再出现在
    // 看板投影（harness.sessions）里。先在这里存下它 —— 本用例测的是
    // reportPrompt 的 pendingCount，只需要一个归属 main-A 的会话对象。
    const aDone = harness.sessions[0]!;
    owner = "main-A";
    harness.manager.spawn({ title: "A 的下一个", task: "干活" });
    await until(() => harness.sessions.filter((s) => s.mainSessionId === "main-A").length >= 2);
    owner = "main-B";
    harness.manager.spawn({ title: "B 的活儿", task: "干活" });
    await until(() => harness.sessions.some((s) => s.mainSessionId === "main-B"));

    const prompt = harness.manager.reportPrompt([
      { session: aDone, report: { state: "ready", summary: "干完了", at: Date.now() } },
    ]);
    // A 名下只有「A 的下一个」还在跑 → 1；B 的那个不算。
    expect(prompt).toContain("1 other child session(s) are still running");
    expect(prompt).not.toContain("2 other child session(s) are still running");
    await harness.manager.dispose();
  }, 60000);

  it("归档只含该主会话名下的超流体（别的会话的不混进来）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "merge", "main-1");
    harness.manager.spawn({ title: "A 的任务", task: "干活" });
    await until(() => harness.sessions[0]?.status === "completed");

    const archived = harness.manager.archivableSessions("main-1");
    expect(archived).toHaveLength(1);
    expect(archived[0]?.mainSessionId).toBe("main-1");
    // 另一个主会话名下一个都没有 —— 归档不能串会话。
    expect(harness.manager.archivableSessions("main-2")).toEqual([]);
  }, 30000);

  it("恢复历史超流体后它回到看板上", () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "merge", "main-1");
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

    expect(harness.sessions).toHaveLength(1);
    expect(harness.sessions[0]?.id).toBe("super-old");
    expect(harness.sessions[0]?.restored).toBe(true);
  });

  it("历史超流体只在它自己的主会话下出现", () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "merge", "main-1");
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

    // 切到别的会话：那个会话看不到别人的历史子会话。
    expect(harness.manager.list("main-2")).toEqual([]);
    expect(harness.manager.list("main-1")).toHaveLength(1);
  });

  it("活着的超流体一直可见（不分主会话）—— 用户得能中断它们", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang", "merge", "main-1");
    harness.manager.spawn({ title: "还在跑", task: "干活" });
    await until(() => harness.sessions[0]?.status === "running");

    // 即便当前主会话不是 main-1，跑着的子会话也不能从看板上消失。
    expect(harness.manager.list("main-2")).toHaveLength(1);

    await harness.manager.cancel(harness.sessions[0]!.id);
  }, 30000);

  // ── 会话隔离回归 ─────────────────────────────────────────────────────────
  // 复现：A 派发 3 个 → 全部中断 → 新建会话 B。此前 list() 把 live 表里的
  // 全部子会话（含 A 的已中断条目）无条件投影给任何主会话，B 的看板/徽标/
  // 工作目录三处都带着 A 的残留；终态条目必须按归属主会话分区。
  it("全部中断后切到新会话：B 看板为空（徽标 0），切回 A 三条已中断仍在", async () => {
    const repo = makeRepo();
    let owner: string | null = "main-A";
    const harness = makeManager(repo, "hang", "merge", () => owner);
    const a1 = harness.manager.spawn({ title: "A1", task: "干活" });
    const a2 = harness.manager.spawn({ title: "A2", task: "干活" });
    const a3 = harness.manager.spawn({ title: "A3", task: "干活" });
    await until(() =>
      [a1, a2, a3].every((s) => harness.manager.get(s.id)?.status === "running"),
    );

    // 宿主「全部中断」按当前主会话归属过滤（super-agent-host.ts cancelAll）。
    const cancelled = await harness.manager.cancelAll("user", { mainSessionId: "main-A" });
    expect(cancelled).toBe(3);
    await until(() =>
      [a1, a2, a3].every((s) => harness.manager.get(s.id)?.status === "cancelled"),
    );

    // 终态仍在 live 表里（禁止全局清空），A 自己的看板要有这 3 条。
    const onA = harness.manager.list("main-A");
    expect(onA).toHaveLength(3);
    expect(onA.every((s) => s.status === "cancelled")).toBe(true);

    // 切到全新会话 B：没有归属 B 的子会话 → 看板投影为空 → 徽标 = list.length = 0。
    owner = "main-B";
    expect(harness.manager.list("main-B")).toHaveLength(0);

    // 切回 A：3 条已中断条目正确恢复（不是被清空，而是按归属重新可见）。
    owner = "main-A";
    const backOnA = harness.manager.list("main-A");
    expect(backOnA).toHaveLength(3);
    expect(backOnA.every((s) => s.status === "cancelled")).toBe(true);
  }, 60000);

  it("全部中断只停当前主会话的子会话，不误伤别的会话仍在跑的超流体", async () => {
    const repo = makeRepo();
    let owner: string | null = "main-A";
    const harness = makeManager(repo, "hang", "merge", () => owner);
    const a1 = harness.manager.spawn({ title: "A1", task: "干活" });
    await until(() => harness.manager.get(a1.id)?.status === "running");

    owner = "main-B";
    const b1 = harness.manager.spawn({ title: "B1", task: "干活" });
    await until(() => harness.manager.get(b1.id)?.status === "running");
    owner = "main-A";

    // A 的「全部中断」只应停 A 名下的 1 个，B 那个仍在跑。
    const cancelled = await harness.manager.cancelAll("user", { mainSessionId: "main-A" });
    expect(cancelled).toBe(1);
    expect(harness.manager.get(a1.id)?.status).toBe("cancelled");
    expect(harness.manager.get(b1.id)?.status).toBe("running");

    await harness.manager.cancelAll("user", { mainSessionId: "main-B" });
  }, 60000);

  it("历史超流体不能被重试（没有进程可以重启），但可以查到", () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "merge", "main-1");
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

    // 查得到（合并/清理要靠它拿分支），但不在活着的会话表里 —— 重试/中断
    // 这些进程级操作天然找不到它，不会去 kill 一个不存在的会话。
    expect(harness.manager.get("super-old")).toBeDefined();
    expect(harness.manager.list("main-1").some((s) => s.id === "super-old")).toBe(true);
  });

  it("归档剥掉运行期字段，但保留分支与工作目录", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang", "merge", "main-1");
    harness.manager.spawn({ title: "改登录", task: "修好它" });
    await until(() => harness.sessions[0]?.status === "running");

    const archived = harness.manager.archivableSessions("main-1");
    expect(archived).toHaveLength(1);
    expect(archived[0]?.isolation.branch).toContain("iflow/super/");
    expect(archived[0]).not.toHaveProperty("pending");
    expect(archived[0]).not.toHaveProperty("progress");

    await harness.manager.cancel(harness.sessions[0]!.id);
  }, 30000);

  it("写 A 的归档不会抹掉 B 的历史记录", () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "merge", "main-1");
    harness.manager.restoreSessions("main-1", [
      {
        id: "super-a",
        title: "A 的活",
        task: "干活",
        status: "cancelled",
        restored: true,
        isolation: { kind: "git_worktree", path: "/tmp/wt-a", branch: "iflow/super/a" },
        mainSessionId: "main-1",
        createdAt: 100,
        updatedAt: 200,
        reports: [],
      },
    ]);
    harness.manager.restoreSessions("main-2", [
      {
        id: "super-b",
        title: "B 的活",
        task: "干活",
        status: "cancelled",
        restored: true,
        isolation: { kind: "git_worktree", path: "/tmp/wt-b", branch: "iflow/super/b" },
        mainSessionId: "main-2",
        createdAt: 300,
        updatedAt: 400,
        reports: [],
      },
    ]);

    // 两个会话各写各的归档 —— 互不干扰。
    expect(harness.manager.archivableSessions("main-1").map((r) => r.id)).toEqual(["super-a"]);
    expect(harness.manager.archivableSessions("main-2").map((r) => r.id)).toEqual(["super-b"]);
    expect(harness.manager.archivableMainSessionIds().sort()).toEqual(["main-1", "main-2"]);
  });

  it("超流体被清理后，那个会话的归档写成空数组（不会又冒出旧记录）", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "complete", "merge", "main-1");
    harness.manager.spawn({ title: "改登录", task: "修好它" });
    await until(() => harness.sessions[0]?.status === "completed");
    // status=completed 在 report:ready 时就置位了，远早于 finally 的异步收尾：
    // 空分支的 worktree 删除 + released 置位。必须等真正收尾完成再动 worktree，
    // 否则 cleanup 的保守闸门会在目录正被删的窗口里把「查看状态失败」误判成
    // 「有未提交改动」而静默拒绝清理，归档也就不会写成空数组（CI 上撞过这个竞态）。
    await until(() => harness.sessions[0]?.integration?.state === "not_needed");
    await until(() => harness.sessions[0]?.isolation.released === true);

    expect(harness.manager.archivableSessions("main-1")).toHaveLength(1);

    // 清理掉它（工作目录删掉，分支按策略处理）。released 已置位 → cleanup 走
    // 早退路径只删记录，不会再碰一个正在被删的目录。
    const cleaned = await harness.manager.cleanup(harness.sessions[0]!.id);
    expect(cleaned.ok).toBe(true);

    // 归档要变空 —— 否则下次恢复又冒出已经清理掉的子会话。
    expect(harness.manager.archivableSessions("main-1")).toEqual([]);
    // 会话本身仍在归档集合里（要写一次空数组把磁盘上的旧记录清掉）。
    expect(harness.manager.archivableMainSessionIds()).toContain("main-1");
  }, 30000);
});

/** 一条最小可用的历史（归档）子会话记录。 */
function archivedChild(id: string, mainSessionId: string): SuperSessionUi {
  return {
    id,
    title: `历史 ${id}`,
    task: "旧任务",
    status: "cancelled",
    restored: true,
    mainSessionId,
    isolation: { kind: "git_worktree", path: `/tmp/${id}`, branch: `iflow/super/${id}` },
    createdAt: 100,
    updatedAt: 200,
    reports: [],
  };
}

describe("super agent · 删除主会话时清理它的超流体（H）", () => {
  it("forgetMainSession 终止活超流体、清掉记录与归档归属，worktree 保留", async () => {
    const repo = makeRepo();
    const harness = makeManager(repo, "hang", "manual", "main-1", 2, { keepWorktree: true });
    const spawned = harness.manager.spawn({ title: "跑着的", task: "长任务" });
    await until(() => harness.sessions[0]?.status === "running");
    harness.manager.restoreSessions("main-1", [archivedChild("super-old", "main-1")]);
    expect(harness.manager.list("main-1")).toHaveLength(2);
    const branch = harness.manager.get(spawned.id)?.isolation.branch;

    const result = await harness.manager.forgetMainSession("main-1");

    // 进程被回收，记录从看板与归档归属里消失。
    expect(result.ids).toEqual([spawned.id]);
    await until(() => harness.clients[0]?.disposed === true);
    expect(harness.manager.list("main-1")).toEqual([]);
    expect(harness.manager.list()).toEqual([]);
    expect(harness.manager.archivableSessions("main-1")).toEqual([]);
    // 归属集合也必须清掉：留着它，下一次落盘会把空归档重新写回磁盘。
    expect(harness.manager.archivableMainSessionIds()).not.toContain("main-1");
    // worktree 与分支保留（删目录不可逆），返回给宿主记日志：活会话与归档
    // 会话各一份 —— 归档的 worktree 也得上报，否则残留目录无人回收。
    expect(result.worktrees).toHaveLength(2);
    const liveWorktree = result.worktrees.find((w) => w.id === spawned.id);
    expect(liveWorktree?.branch).toBe(branch);
    const archivedWorktree = result.worktrees.find((w) => w.id === "super-old");
    expect(archivedWorktree?.path).toBe("/tmp/super-old");
    expect(archivedWorktree?.branch).toBe("iflow/super/super-old");

    await harness.manager.dispose();
  }, 30000);

  it("只清目标会话：别的会话名下的超流体不受影响", async () => {
    const repo = makeRepo();
    let owner = "main-1";
    const harness = makeManager(repo, "hang", "manual", () => owner);
    harness.manager.spawn({ title: "A 的孩子", task: "干活" });
    await until(() => harness.sessions.length === 1);
    owner = "main-2";
    harness.manager.spawn({ title: "B 的孩子", task: "干活" });
    await until(() => harness.manager.list().length === 2);

    const result = await harness.manager.forgetMainSession("main-1");

    expect(result.ids).toHaveLength(1);
    const remaining = harness.manager.list();
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.mainSessionId).toBe("main-2");

    await harness.manager.dispose();
  }, 30000);
});
