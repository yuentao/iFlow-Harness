/**
 * 真实 ACP 链路回归：`_iflow/user/questions` → Stop → `session/cancel`。
 *
 * 用真实的 `AcpClient`（真实 JSON-RPC stdio 传输）+ 最小的 ACP agent（在
 * prompt 里发一条提问请求并挂住）+ 真实的 ChatPanel 提问/停止处理函数。
 * 断言三件事同时成立：提问卡弹出、宿主以空答案结清并清卡、agent 真的收到
 * session/cancel。真实的模型提问需要 API 凭据，本测试用协议层替身覆盖
 * 宿主 ↔ CLI 的整条 wire 链路。
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import path from "node:path";
import os from "node:os";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ChatPanel } from "../src/panel/panel.js";
import { AcpClient } from "../src/acp/client.js";
import type { PanelServices } from "../src/panel/panel.js";
import type { UserQuestionsRequest, UserQuestionsResponse } from "../src/acp/protocol.js";
import type { SessionState } from "../shared/messages.js";
import { setConfigOverrides } from "./vscode-stub.js";
import type * as vscode from "vscode";

const here = path.dirname(fileURLToPath(import.meta.url));

/** Minimal agent: raises `_iflow/user/questions` on prompt, holds it until cancel. */
const AGENT = `
import { appendFileSync } from "node:fs";
const dump = process.env.AGENT_DUMP;
const log = (e) => appendFileSync(dump, JSON.stringify(e) + "\\n");
let buf = "";
let resolvePrompt = null;
let cancelled = false;
function send(m) { process.stdout.write(JSON.stringify(m) + "\\n"); }
async function handle(msg) {
  if (msg.id !== undefined && msg.method === undefined) {
    log({ event: "answer_received", answers: msg.result?.answers ?? {} });
    return;
  }
  switch (msg.method) {
    case "initialize":
      send({ jsonrpc: "2.0", id: msg.id, result: { protocolVersion: 1, agentCapabilities: { loadSession: false, promptCapabilities: {} }, authMethods: [], agentInfo: { name: "question-agent" } } });
      break;
    case "session/new":
      send({ jsonrpc: "2.0", id: msg.id, result: { sessionId: "wire-session", modes: { currentModeId: "default", availableModes: [{ id: "default", name: "Default" }] } } });
      break;
    case "session/prompt": {
      log({ event: "question_sent" });
      send({ jsonrpc: "2.0", id: "wire-q-1", method: "_iflow/user/questions", params: { sessionId: msg.params.sessionId, questions: [{ header: "framework", question: "Which framework?", options: [], multiSelect: false }] } });
      await new Promise((r) => { resolvePrompt = r; });
      send({ jsonrpc: "2.0", id: msg.id, result: { stopReason: cancelled ? "cancelled" : "end_turn" } });
      log({ event: "prompt_replied", cancelled });
      break;
    }
    case "session/cancel":
      cancelled = true;
      log({ event: "cancel_received" });
      resolvePrompt?.();
      send({ jsonrpc: "2.0", id: msg.id, result: {} });
      break;
    default:
      send({ jsonrpc: "2.0", id: msg.id, result: {} });
  }
}
process.stdin.on("data", async (chunk) => {
  buf += chunk.toString();
  let i;
  while ((i = buf.indexOf("\\n")) >= 0) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    if (!line.trim()) continue;
    try { await handle(JSON.parse(line)); } catch (e) { log({ event: "error", message: String(e) }); }
  }
});
`;

function makeContext(storageDir: string): vscode.ExtensionContext {
  const store = new Map<string, unknown>();
  const state = {
    get: <T>(k: string, d?: T): T => (store.has(k) ? store.get(k) as T : d as T),
    update: (k: string, v: unknown) => { store.set(k, v); return Promise.resolve(); },
    keys: () => [...store.keys()],
    delete: (k: string) => { store.delete(k); return Promise.resolve(); },
  };
  return {
    subscriptions: [], secrets: { get: () => Promise.resolve(undefined), store: () => Promise.resolve(), delete: () => Promise.resolve() },
    workspaceState: state, globalState: state,
    extensionUri: { fsPath: here }, extensionPath: here, extensionMode: 3, logPath: here,
    storageUri: { fsPath: storageDir }, globalStorageUri: { fsPath: storageDir },
    storagePath: storageDir, globalStoragePath: storageDir,
    asAbsolutePath: (p: string) => path.join(here, p),
  } as unknown as vscode.ExtensionContext;
}

function makeWatchers(): NonNullable<PanelServices["watchers"]> {
  const noop = () => ({ dispose: () => {} });
  return [
    { dispose: () => {}, onDidCreate: noop, onDidChange: noop, onDidDelete: noop } as never,
    { dispose: () => {}, onDidCreate: noop, onDidChange: noop, onDidDelete: noop } as never,
  ];
}

type Internals = {
  client: AcpClient | null;
  /** promptWithRetry records the in-flight id before sending session/prompt. */
  promptRequestSessionId: string | null;
  handleWebviewMessage: (msg: { type: string; [k: string]: unknown }) => Promise<void>;
  userQuestionsFromAgent: (req: UserQuestionsRequest) => Promise<UserQuestionsResponse>;
  pendingQuestions: Map<string, unknown>;
  store: { getState: () => SessionState; sessionStarted: (m: { sessionId: string }) => void };
};

async function waitFor(predicate: () => boolean, label: string, timeoutMs = 5000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${label}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}

describe("真实 ACP 链路：user/questions → Stop → session/cancel", () => {
  let dir: string;
  let panel: ChatPanel;
  let p: Internals;
  let client: AcpClient;
  let dump: string;
  let questionSettled: Promise<UserQuestionsResponse> | null = null;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), "iflow-wire-stop-"));
    dump = path.join(dir, "events.jsonl");
    await writeFile(path.join(dir, "agent.mjs"), AGENT);
    setConfigOverrides({ checkpoints: false });
    panel = new ChatPanel(makeContext(dir), { workspaceRoot: here, watchers: makeWatchers() });
    p = panel as unknown as Internals;
    client = new AcpClient(
      { command: process.execPath, args: [path.join(dir, "agent.mjs")], cwd: here, env: { AGENT_DUMP: dump } },
      { onUserQuestions: (req) => { questionSettled = p.userQuestionsFromAgent(req); return questionSettled; } },
    );
    await client.connect();
    const session = await client.newSession({ cwd: here, mcpServers: [] });
    p.client = client;
    p.store.sessionStarted({ sessionId: session.sessionId });
  });

  afterEach(async () => {
    await client.dispose().catch(() => {});
    await panel.dispose();
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });

  it("提问请求到达后 Stop：宿主结清并清卡，CLI 也收到 cancel", async () => {
    const sid = p.store.getState().sessionId!;
    // 真实在飞 prompt（agent 发提问请求并挂住）。手动补上 promptWithRetry
    // 本会记录的在飞 id，让 Stop 真的写出 session/cancel。
    void client.prompt({ sessionId: sid, prompt: [{ type: "text", text: "ask me" }] }).catch(() => {});
    p.promptRequestSessionId = sid;
    await waitFor(() => p.store.getState().pendingQuestions !== null, "question card");
    expect(p.pendingQuestions.size).toBe(1);

    await p.handleWebviewMessage({ type: "cancel" });
    await waitFor(() => p.pendingQuestions.size === 0, "pending question settled");

    expect(p.store.getState().pendingQuestions).toBeNull();
    await expect(questionSettled!).resolves.toEqual({ answers: {} });

    // session/cancel 与提问答案的回复都在 handleWebviewMessage 返回前就发出，
    // 但 agent 是独立进程，把事件追加到日志是异步的：原先读完立刻断言，Windows
    // CI 上稳定抢在落盘之前。沿用上面的 waitFor 确定性轮询等待全部 wire 事件
    // 出现，不引入固定 sleep。
    const expectedEvents = ["question_sent", "cancel_received", "answer_received"];
    await waitFor(
      () => {
        try {
          const text = readFileSync(dump, "utf8");
          return expectedEvents.every((event) => text.includes(`"event":"${event}"`));
        } catch {
          return false;
        }
      },
      "agent wire events",
    );

    const raw = await readFile(dump, "utf8");
    const events = raw.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
    expect(events.map((e) => e.event)).toContain("question_sent");
    expect(events.map((e) => e.event)).toContain("cancel_received");
    expect(events.find((e) => e.event === "answer_received")).toEqual({ event: "answer_received", answers: {} });
  }, 20000);
});
