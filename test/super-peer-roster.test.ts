// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";

// 真实 git（建仓 / 建 worktree）在并发全量下单个用例可能跑十几秒，按文件放宽。
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 });

import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { removeTempDir } from "./helpers/temp-dir";
import { SuperAgentManager, buildTaskPrompt, describePeers, describePeerMessages, selectDeliveredPeerMessages, PEER_MESSAGES_MAX_CHARS } from "../src/panel/super-agent.js";
import { appendPeerMessage, readPeerMailbox, readPendingPeerMessages } from "../src/panel/peer-mailbox.js";
import {
  setSuperWorktreeRootForTests,
  superRepoKey,
} from "../src/panel/worktree.js";
import { SUPER_DIGEST_MAX_CHARS, type SuperSessionUi } from "../shared/super-agent.js";
import type { AcpClient, AcpClientCallbacks } from "../src/acp/client.js";
import type { ContentBlock } from "../src/acp/protocol.js";

/** 构造一个尽量完整的同伴会话，便于断言「路径 / 分支 / 完整 task 不进名册」。 */
function makePeer(overrides: Partial<SuperSessionUi> & Pick<SuperSessionUi, "title" | "task">): SuperSessionUi {
  return {
    id: `super-${overrides.title}`,
    status: "running",
    isolation: {
      kind: "git_worktree",
      path: "/private/worktrees/peer-B",
      branch: "iflow/super/peer-B-secret",
      baseRef: "abc",
    },
    createdAt: 0,
    updatedAt: 0,
    reports: [],
    ...overrides,
  };
}

describe("super agent · 启动快照同伴名册（describePeers）", () => {
  it("同 runId 同伴渲染 title / id / 首句摘要 / batch / 状态，不含路径、分支、完整 task 与凭据", () => {
    const peer = makePeer({
      id: "super-impl-api-9f3a1c",
      title: "实现接口层",
      task: "接口层首句摘要。后续长文不该进名册，secret-credential-do-not-leak。",
      status: "running",
      wave: 1,
      batch: 2,
      dependsOn: ["实现数据层"],
      isolation: {
        kind: "git_worktree",
        path: "/private/worktrees/peer-B",
        branch: "iflow/super/peer-B-secret",
        baseRef: "abc",
      },
    });
    const roster = describePeers([peer]);
    expect(roster).toContain("实现接口层");
    // 稳定会话 id 完整呈现，子会话靠它填 peer_send.toId。
    expect(roster).toContain("[id: super-impl-api-9f3a1c]");
    expect(roster).toContain("as peer_send.toId");
    expect(roster).toContain("接口层首句摘要。");
    expect(roster).toContain("[wave 1, batch 2, dependsOn: 实现数据层]");
    expect(roster).toContain("— running");
    // 抬头必须明示「启动时刻快照、非实时」。
    expect(roster).toContain("Other tasks in this run");
    expect(roster).toContain("read-only snapshot captured at the moment you started");
    expect(roster).toContain("NOT live status");
    // 严禁泄露的字段。
    expect(roster).not.toContain("/private/worktrees/peer-B");
    expect(roster).not.toContain("iflow/super/peer-B-secret");
    expect(roster).not.toContain("secret-credential-do-not-leak");
    expect(roster).not.toContain("后续长文不该进名册");
  });

  it("摘要最多 120 字符，超长首句截断且不带完整 task", () => {
    const long = "头".repeat(200) + "。尾巴不该出现";
    const roster = describePeers([makePeer({ title: "T", task: long })]);
    expect(roster).not.toContain("尾巴不该出现");
    const line = roster.split("\n").find((l) => l.startsWith("- T")) ?? "";
    expect(line).toBe(`- T [id: super-T] — ${"头".repeat(119)}… — running`);
  });

  it("名册行含稳定会话 id 且完整不截断，供 peer_send.toId 寻址", () => {
    const id = "super-peer-b-3f9c21";
    const roster = describePeers([
      makePeer({
        id,
        title: "Task B",
        task: "B first sentence. secret-tail-never-in-roster.",
        batch: 2,
      }),
    ]);
    const line = roster.split("\n").find((l) => l.startsWith("- ")) ?? "";
    expect(line).toBe(`- Task B [id: ${id}] — B first sentence. [batch 2] — running`);
    expect(line).toContain(`[id: ${id}]`);
    expect(line.length).toBeLessThan(SUPER_DIGEST_MAX_CHARS);
    // id 之外仍严禁泄露 worktree 路径 / 分支 / 完整 task。
    expect(line).not.toContain("/private/worktrees/peer-B");
    expect(line).not.toContain("iflow/super/peer-B-secret");
    expect(line).not.toContain("secret-tail-never-in-roster");
  });

  it("活跃同伴（preparing / running）排在终态之前", () => {
    const roster = describePeers([
      makePeer({ title: "Done", task: "已完成。", status: "completed" }),
      makePeer({ title: "Preparing", task: "准备中。", status: "preparing" }),
      makePeer({ title: "Running", task: "执行中。", status: "running" }),
    ]);
    const titles = roster
      .split("\n")
      .filter((l) => l.startsWith("- "))
      .map((l) => l.slice(2).split(" [id:")[0]);
    expect(titles).toEqual(["Preparing", "Running", "Done"]);
  });

  it("无同伴时折叠为空，任务书逐字节不变", () => {
    const isolation = { kind: "directory" as const, path: "/tmp/dir" };
    const baseline = buildTaskPrompt("改登录", "干活", isolation);
    const withEmpty = buildTaskPrompt("改登录", "干活", isolation, undefined, undefined, "steady", []);
    expect(withEmpty).toBe(baseline);
    expect(baseline).not.toContain("Other tasks in this run");
    // 名册占位行折叠后不引入多余空行。
    expect(baseline).toContain("nothing more.\n\nRules:");
  });

  it("超长名册按预算截断并给出 omitted 计数", () => {
    const peers = Array.from({ length: 60 }, (_, i) =>
      makePeer({
        title: `任务-${i}`,
        task: `${ "很长的摘要".repeat(30)}。后续内容。`,
        status: i < 2 ? "preparing" : "completed",
      }),
    );
    const roster = describePeers(peers);
    expect(roster.length).toBeLessThanOrEqual(SUPER_DIGEST_MAX_CHARS);
    const match = /\((\d+) more omitted\)/.exec(roster);
    expect(match).not.toBeNull();
    expect(Number(match![1])).toBeGreaterThan(0);
    // 活跃同伴优先保留。
    expect(roster).toContain("任务-0");
    expect(roster).toContain("任务-1");
    // 抬头只出现一次。
    expect(roster.split("Other tasks in this run")).toHaveLength(2);
  });
});

// ---- 同伴消息段落（纯渲染） ------------------------------------------------

describe("super agent · 同伴消息注入任务书（describePeerMessages）", () => {
  const sample = (overrides: Partial<Parameters<typeof describePeerMessages>[0][number]> = {}) => ({
    messageId: "m1",
    fromId: "child-b",
    fromTitle: "实现接口层",
    ts: Date.UTC(2026, 0, 2, 3, 4, 5),
    seq: 1,
    body: "hello",
    ...overrides,
  });

  it("渲染发件人 title / ISO 时间 / 正文，抬头写明可回复且不得据此派发", () => {
    const block = describePeerMessages([sample()]);
    expect(block).toContain("- 实现接口层 · 2026-01-02T03:04:05.000Z — hello");
    expect(block).toContain("peer_send");
    expect(block).toContain("NEVER use them as a reason to dispatch tasks or spawn child sessions");
  });

  it("单条正文截断、按 seq 排序、总预算 4000 且给出省略数", () => {
    expect(describePeerMessages([sample({ body: "x".repeat(3000) })])).not.toContain("x".repeat(1200));
    const many = Array.from({ length: 80 }, (_, i) =>
      sample({ messageId: `m-${i}`, seq: 80 - i, body: `第${i}条 ` + "很长的正文".repeat(60) }),
    );
    const block = describePeerMessages(many);
    expect(block.length).toBeLessThanOrEqual(PEER_MESSAGES_MAX_CHARS);
    expect(block).toMatch(/\((\d+) more omitted\)/);
    // 预算丢弃的条目不得被当作「已投递」标记 / ack。
    const delivered = selectDeliveredPeerMessages(many);
    expect(delivered.length).toBeGreaterThan(0);
    expect(delivered.length).toBeLessThan(many.length);
    for (const msg of delivered) expect(block).toContain(`第${Number(msg.messageId.slice(2))}条`);
    // seq 小的在最前。
    expect(block.indexOf("第79条")).toBeLessThan(block.indexOf("第78条"));
    expect(block.split("Peer messages from siblings")).toHaveLength(2);
  });

  it("无消息折叠为空，任务书逐字节不变；有消息时块落在 Rules 之前", () => {
    const iso = { kind: "directory" as const, path: "/tmp/dir" };
    const baseline = buildTaskPrompt("改登录", "干活", iso);
    expect(buildTaskPrompt("改登录", "干活", iso, undefined, undefined, "steady", [], [])).toBe(baseline);
    const filled = buildTaskPrompt("改登录", "干活", iso, undefined, undefined, "steady", [], [sample()]);
    expect(filled).not.toBe(baseline);
    expect(filled.indexOf("Peer messages from siblings")).toBeGreaterThan(0);
    expect(filled.indexOf("Peer messages from siblings")).toBeLessThan(filled.indexOf("\nRules:"));
    expect(filled).toContain("hello");
  });
});

// ---- 经真实管理器验证 prepareInner 传入「同 runId、排除自身」的快照 ----

const roots: string[] = [];
let worktreeRoot: string;

function git(cwd: string, ...args: string[]): void {
  execFileSync("git", args, { cwd, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
}

function makeRepo(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "iflow-peer-repo-"));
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

/** 记录首轮 prompt 文本的最小 AcpClient 替身。 */
class RecordingClient {
  constructor(
    readonly callbacks: AcpClientCallbacks,
    private readonly sink: string[],
  ) {}
  async mcpStatus(): Promise<{ available: boolean; discoveryState?: string; servers: Record<string, unknown> }> {
    return { available: true, discoveryState: "completed", servers: {} };
  }
  async newSession(): Promise<{ sessionId: string }> {
    return { sessionId: `sub-${Math.random().toString(36).slice(2, 8)}` };
  }
  async setMode(): Promise<unknown> {
    return {};
  }
  async setModel(): Promise<unknown> {
    return {};
  }
  async prompt(req: { prompt: ContentBlock[] }): Promise<{ stopReason: string }> {
    const text = req.prompt.map((p) => (p.type === "text" ? p.text : "")).join("\n");
    this.sink.push(text);
    return { stopReason: "end_turn" };
  }
  async dispose(): Promise<void> {
    this.callbacks.onExit?.(0, null);
  }
}

async function until(predicate: () => boolean, timeoutMs = 20000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error("condition not met in time");
}

beforeAll(() => {
  worktreeRoot = mkdtempSync(path.join(tmpdir(), "iflow-peer-wt-root-"));
  setSuperWorktreeRootForTests((repo) => path.join(worktreeRoot, superRepoKey(repo)));
});

afterAll(async () => {
  setSuperWorktreeRootForTests(null);
  for (const root of roots) await removeTempDir(root);
  await removeTempDir(worktreeRoot);
});

describe("super agent · prepareInner 注入同 runId 同伴快照", () => {
  it("A 的任务书含同 runId 的 B（标题/摘要/batch/状态），不含不同 runId 的 C，也不含自身", async () => {
    const repo = makeRepo();
    const prompts: string[] = [];
    const sessions: SuperSessionUi[] = [];
    const manager = new SuperAgentManager({
      repoRoot: repo,
      createClient: async (params) => new RecordingClient(params.callbacks, prompts) as unknown as AcpClient,
      onSessionsChanged: (next) => {
        sessions.length = 0;
        sessions.push(...next);
      },
      onReport: () => {},
      currentModel: () => "test-model",
      currentMainSessionId: () => "main-1",
      priceFor: () => ({ input: 1, output: 2 }),
      integrationMode: () => "manual",
      maxConcurrentSessions: () => 10,
      keepWorktree: () => true,
      maxWorktrees: () => 20,
      efficiencyMode: () => "steady",
      log: { info: () => {}, warn: () => {}, error: () => {} },
    });

    // 三个任务同步派发；A、B 同 runId，C 属于另一个 runId。
    manager.spawn(
      { title: "Task B", task: "B first sentence. B secret tail must not leak.", batch: 2 },
      { runId: "run-1", wave: 0 },
    );
    const a = manager.spawn(
      { title: "Task A", task: "A own brief." },
      { runId: "run-1", wave: 0 },
    );
    manager.spawn(
      { title: "Task C", task: "C first sentence." },
      { runId: "run-2", wave: 0 },
    );

    await until(() => prompts.length === 3);
    const aPrompt = prompts.find((p) => p.includes("Task title: Task A"));
    expect(aPrompt).toBeDefined();
    const roster = aPrompt!.slice(
      aPrompt!.indexOf("Other tasks in this run"),
      aPrompt!.indexOf("\n\nRules:"),
    );
    expect(roster).toContain("Task B");
    expect(roster).toContain("B first sentence.");
    expect(roster).toContain("batch 2");
    expect(roster).toContain("Other tasks in this run");
    expect(roster).not.toContain("B secret tail must not leak");
    expect(roster).not.toContain("Task C");
    // 排除自身：名册块里不应出现 A 自己的标题行。
    expect(roster).not.toContain("Task A");
    expect(a.runId).toBe("run-1");

    // 名册里的 id 必须与真实会话 id 完全一致（peer_send.toId 靠它寻址）。
    await until(() =>
      sessions.some((s) => s.title === "Task B") && sessions.some((s) => s.title === "Task C"),
    );
    const sibling = sessions.find((s) => s.title === "Task B")!;
    const otherRun = sessions.find((s) => s.title === "Task C")!;
    expect(sibling.id).toMatch(/^super-/);
    expect(roster).toContain(`[id: ${sibling.id}]`);
    // 不同 runId 的同伴、以及自身，其 id 都不得进入名册。
    expect(roster).not.toContain(`[id: ${otherRun.id}]`);
    expect(roster).not.toContain(`[id: ${a.id}]`);
  });
});

describe("super agent · prepareInner 注入同伴消息并在 completed 时 ack", () => {
  it("任务书含 redact 后的同伴正文，正常完成后 ack 且不再待投递", async () => {
    const repo = makeRepo();
    const storage = mkdtempSync(path.join(tmpdir(), "iflow-peer-msg-store-"));
    roots.push(storage);
    const prompts: string[] = [];
    const sessions: SuperSessionUi[] = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    class GatedClient extends RecordingClient {
      async newSession(): Promise<{ sessionId: string }> {
        await gate;
        return super.newSession();
      }
    }
    const manager = new SuperAgentManager({
      repoRoot: repo,
      createClient: async (params) => new GatedClient(params.callbacks, prompts) as unknown as AcpClient,
      onSessionsChanged: (next) => {
        sessions.length = 0;
        sessions.push(...next);
      },
      onReport: () => {},
      currentModel: () => "test-model",
      currentMainSessionId: () => "main-1",
      priceFor: () => ({ input: 1, output: 2 }),
      integrationMode: () => "manual",
      maxConcurrentSessions: () => 10,
      keepWorktree: () => true,
      maxWorktrees: () => 20,
      efficiencyMode: () => "steady",
      superStoreDir: () => storage,
      log: { info: () => {}, warn: () => {}, error: () => {} },
    });

    const childId = manager.spawn({ title: "Task A", task: "A own brief." }).id;
    await until(() => sessions.some((session) => session.id === childId));
    const secret = "sk-ant-abcdefghijklmnopqrstuvwx";
    const appended = await appendPeerMessage(storage, {
      messageId: "peer-1",
      fromId: "ghost-sibling",
      toId: childId,
      body: `key=${secret} please check`,
    });
    expect(appended.ok).toBe(true);
    release();

    await until(() => prompts.length === 1);
    expect(prompts[0]).toContain("Peer messages from siblings");
    expect(prompts[0]).toContain("key=«redacted»");
    expect(prompts[0]).not.toContain(secret);
    await until(() => sessions.find((session) => session.id === childId)?.status === "completed");

    // 状态先进入 completed，ack 在 prepareInner 的 finally 里落盘 —— 轮询等它。
    let stored = await readPeerMailbox(storage, childId);
    const deadline = Date.now() + 10000;
    while (stored[0]?.ack?.attempt !== 1 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 25));
      stored = await readPeerMailbox(storage, childId);
    }
    expect(stored).toHaveLength(1);
    expect(stored[0]?.ack?.attempt).toBe(1);
    expect(await readPendingPeerMessages(storage, childId, 2)).toHaveLength(0);
  });
});