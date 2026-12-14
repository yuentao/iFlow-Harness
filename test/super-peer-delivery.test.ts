import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 });

import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { removeTempDir } from "./helpers/temp-dir";
import { SuperAgentManager } from "../src/panel/super-agent.js";
import { appendPeerMessage, readPeerMailbox, readPendingPeerMessages } from "../src/panel/peer-mailbox.js";
import { setSuperWorktreeRootForTests, superRepoKey } from "../src/panel/worktree.js";
import type { SuperSessionUi } from "../shared/super-agent.js";
import type { AcpClient, AcpClientCallbacks } from "../src/acp/client.js";
import type { ContentBlock, PeerDeliveryResponse } from "../src/acp/protocol.js";

const roots: string[] = [];
let worktreeRoot: string;

beforeAll(() => {
  worktreeRoot = mkdtempSync(path.join(tmpdir(), "iflow-peer-delivery-wt-"));
  setSuperWorktreeRootForTests((repo) => path.join(worktreeRoot, superRepoKey(repo)));
});

afterAll(async () => {
  setSuperWorktreeRootForTests(null);
  for (const root of roots) await removeTempDir(root);
  await removeTempDir(worktreeRoot);
});

function git(cwd: string, ...args: string[]): void {
  execFileSync("git", args, { cwd, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
}

function makeRepo(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "iflow-peer-delivery-repo-"));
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

class DeliveryClient {
  readonly calls: Array<{ sessionId: string; envelope: unknown }> = [];
  constructor(
    readonly callbacks: AcpClientCallbacks,
    private readonly notifyNewSession: () => void,
    private readonly reply: () => PeerDeliveryResponse,
    private readonly promptGate?: Promise<void>,
  ) {}
  async mcpStatus(): Promise<{ available: boolean; servers: Record<string, unknown> }> {
    return { available: true, servers: {} };
  }
  async newSession(): Promise<{ sessionId: string }> {
    this.notifyNewSession();
    return { sessionId: `cli-${Math.random().toString(36).slice(2, 9)}` };
  }
  async setMode(): Promise<unknown> { return {}; }
  async setModel(): Promise<unknown> { return {}; }
  async setTokensLimit(): Promise<unknown> { return {}; }
  async setThink(): Promise<unknown> { return {}; }
  async deliverPeerMessage(sessionId: string, envelope: unknown): Promise<PeerDeliveryResponse> {
    this.calls.push({ sessionId, envelope });
    return this.reply();
  }
  async prompt(_req: { prompt: ContentBlock[] }): Promise<{ stopReason: string }> {
    if (this.promptGate) await this.promptGate;
    return { stopReason: "end_turn" };
  }
  isAlive(): boolean { return true; }
  async dispose(): Promise<void> { this.callbacks.onExit?.(0, null); }
}

function makeManager(
  repo: string,
  storage: string,
  createClient: (callbacks: AcpClientCallbacks) => Promise<AcpClient> | AcpClient,
  sessionsSink: (next: readonly SuperSessionUi[]) => void,
): SuperAgentManager {
  return new SuperAgentManager({
    repoRoot: repo,
    createClient: async (params) => await createClient(params.callbacks),
    onSessionsChanged: sessionsSink,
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
}

async function until(predicate: () => boolean, timeoutMs = 20000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error("condition not met in time");
}

function env(messageId: string, toId: string) {
  return { messageId, fromId: "child-sender", toId, seq: 1, ts: Date.now(), body: "fact: ready" };
}

describe("super agent · 运行中实时投递（B 案）", () => {
  it("活客户端 accepted：标记本 attempt 已投递，completed 后 ack；同 attempt 不再待投递", async () => {
    const repo = makeRepo();
    const storage = mkdtempSync(path.join(tmpdir(), "iflow-realtime-store-"));
    roots.push(storage);
    const sessions: SuperSessionUi[] = [];
    let release!: () => void;
    const promptGate = new Promise<void>((resolve) => { release = resolve; });
    let client!: DeliveryClient;
    let ready!: () => void;
    const newSessionGate = new Promise<void>((resolve) => { ready = resolve; });
    const manager = makeManager(repo, storage, (callbacks) => {
      client = new DeliveryClient(callbacks, ready, () => ({ accepted: true }), promptGate);
      return client as unknown as AcpClient;
    }, (next) => { sessions.length = 0; sessions.push(...next); });

    const childId = manager.spawn({ title: "Task A", task: "A own brief." }).id;
    await until(() => sessions.some((s) => s.id === childId));
    await newSessionGate;
    await until(() => sessions.find((s) => s.id === childId)?.cliSessionId !== undefined);

    const peerEnvelope = env("rt-ok", childId);
    const appended = await appendPeerMessage(storage, peerEnvelope);
    expect(appended.ok).toBe(true);
    await manager.deliverPeerMessageToLiveClient(peerEnvelope);

    expect(client.calls).toHaveLength(1);
    expect(client.calls[0]?.sessionId).toBe(sessions.find((s) => s.id === childId)?.cliSessionId);
    expect((await readPeerMailbox(storage, childId))[0]?.delivery?.attempt).toBe(1);
    expect(await readPendingPeerMessages(storage, childId, 1)).toHaveLength(0);

    release();
    await until(() => sessions.find((s) => s.id === childId)?.status === "completed");
    const deadline = Date.now() + 10000;
    let acked = false;
    while (Date.now() < deadline) {
      const stored = await readPeerMailbox(storage, childId);
      if (stored[0]?.ack?.attempt === 1) { acked = true; break; }
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    expect(acked).toBe(true);
  });

  it("unsupported / 失败：不标记投递、保留信箱交给 A 案，且不重复尝试", async () => {
    const repo = makeRepo();
    const storage = mkdtempSync(path.join(tmpdir(), "iflow-realtime-store-"));
    roots.push(storage);
    const sessions: SuperSessionUi[] = [];
    let release!: () => void;
    const promptGate = new Promise<void>((resolve) => { release = resolve; });
    let client!: DeliveryClient;
    let ready!: () => void;
    const newSessionGate = new Promise<void>((resolve) => { ready = resolve; });
    const manager = makeManager(repo, storage, (callbacks) => {
      client = new DeliveryClient(callbacks, ready, () => ({ accepted: false, reason: "unsupported" }), promptGate);
      return client as unknown as AcpClient;
    }, (next) => { sessions.length = 0; sessions.push(...next); });

    const childId = manager.spawn({ title: "Task B", task: "B own brief." }).id;
    await until(() => sessions.some((s) => s.id === childId));
    await newSessionGate;

    const peerEnvelope = env("rt-fail", childId);
    const appended = await appendPeerMessage(storage, peerEnvelope);
    expect(appended.ok).toBe(true);
    await manager.deliverPeerMessageToLiveClient(peerEnvelope);
    await manager.deliverPeerMessageToLiveClient(peerEnvelope);

    // 两次主动投递都被拒，信箱里没有任何 delivery 标记 —— A 案启动/重试仍可注入。
    expect(client.calls.length).toBeGreaterThanOrEqual(2);
    expect(await readPendingPeerMessages(storage, childId, 1)).toHaveLength(1);
    expect((await readPeerMailbox(storage, childId))[0]?.delivery).toBeUndefined();

    release();
    await until(() => sessions.find((s) => s.id === childId)?.status === "completed");
    expect((await readPeerMailbox(storage, childId))[0]?.ack).toBeUndefined();
  });

  it("没有活客户端时不尝试投递，信箱完整保留", async () => {
    const repo = makeRepo();
    const storage = mkdtempSync(path.join(tmpdir(), "iflow-realtime-store-"));
    roots.push(storage);
    const sessions: SuperSessionUi[] = [];
    let client!: DeliveryClient;
    let startClient!: () => void;
    const clientGate = new Promise<void>((resolve) => { startClient = resolve; });
    const manager = makeManager(repo, storage, (callbacks) => {
      client = new DeliveryClient(callbacks, () => {}, () => ({ accepted: true }));
      return clientGate.then(() => client as unknown as AcpClient);
    }, (next) => { sessions.length = 0; sessions.push(...next); });

    const childId = manager.spawn({ title: "Task C", task: "C own brief." }).id;
    await until(() => sessions.some((s) => s.id === childId) && !!client);

    const peerEnvelope = env("rt-no-client", childId);
    const appended = await appendPeerMessage(storage, peerEnvelope);
    expect(appended.ok).toBe(true);
    await manager.deliverPeerMessageToLiveClient(peerEnvelope);
    expect(client.calls).toHaveLength(0);
    expect(await readPendingPeerMessages(storage, childId, 1)).toHaveLength(1);

    startClient();
  });
});
