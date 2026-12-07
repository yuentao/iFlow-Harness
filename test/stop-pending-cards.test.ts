/**
 * 回归：主会话提问卡待答时点击「停止生成」必须同时收回卡片、结清请求。
 *
 * 症状（2026-12）：`cancelAllPendingQuestions` 只 resolve 了 CLI 等待的
 * `_iflow/user/questions` promise、清掉宿主 pending map，却漏了
 * `store.clearQuestions(id)` —— `SessionState.pendingQuestions` 仍持有那张卡，
 * webview 因此一直渲染它，点停止后卡片卡死。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import path from "node:path";
import os from "node:os";
import { mkdtemp, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { ChatPanel } from "../src/panel/panel.js";
import type { PanelServices } from "../src/panel/panel.js";
import type { UserQuestionsRequest, UserQuestionsResponse } from "../src/acp/protocol.js";
import type { PendingApprovalUi, SessionState } from "../shared/messages.js";
import { setConfigOverrides } from "./vscode-stub.js";
import type * as vscode from "vscode";

const here = path.dirname(fileURLToPath(import.meta.url));

function makeContext(storageDir: string): vscode.ExtensionContext {
  const store = new Map<string, unknown>();
  const state = {
    get: <T>(key: string, defaultValue?: T): T => (store.has(key) ? (store.get(key) as T) : (defaultValue as T)),
    update: (key: string, value: unknown) => { store.set(key, value); return Promise.resolve(); },
    keys: () => [...store.keys()],
    delete: (key: string) => { store.delete(key); return Promise.resolve(); },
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
  } as unknown as vscode.ExtensionContext;
}

function makeWatchers(): NonNullable<PanelServices["watchers"]> {
  const noop = () => ({ dispose: () => {} });
  return [
    { dispose: () => {}, onDidCreate: noop, onDidChange: noop, onDidDelete: noop },
    { dispose: () => {}, onDidCreate: noop, onDidChange: noop, onDidDelete: noop },
  ];
}

type PromptClient = {
  cancel: ReturnType<typeof vi.fn<(sessionId: string) => void>>;
  prompt: ReturnType<typeof vi.fn<(req: unknown, timeoutMs?: number) => Promise<{ stopReason: string }>>>;
};

type Internals = {
  client: PromptClient | null;
  handleWebviewMessage: (msg: { type: string; [k: string]: unknown }) => Promise<void>;
  userQuestionsFromAgent: (req: UserQuestionsRequest) => Promise<UserQuestionsResponse>;
  handleQuestionAnswers: (id: string, answers: Record<string, string | string[]>) => void;
  pendingQuestions: Map<string, unknown>;
  ensureClient: () => Promise<unknown>;
  persistActiveTranscript: () => Promise<void>;
  touchActiveSession: () => Promise<void>;
  maybeGenerateAiTitle: (id: string) => Promise<void>;
  store: {
    getState: () => SessionState;
    sessionStarted: (meta: { sessionId: string }) => void;
    userPrompt: (text: string) => void;
  };
};

const questionRequest: UserQuestionsRequest = {
  sessionId: "stop-card-session",
  questions: [{ header: "framework", question: "Which framework?", options: [], multiSelect: false }],
};

const legacyApproval: PendingApprovalUi = {
  id: "legacy-approval",
  toolName: "edit",
  title: "stale approval",
  toolKind: "edit",
  locations: [],
  options: [],
  deadline: 0,
  timeoutMs: 0,
};

async function flush(): Promise<void> {
  await new Promise((r) => setTimeout(r, 0));
}

describe("停止生成时收回待处理提问卡", () => {
  let panel: ChatPanel;
  let p: Internals;
  let storageDir: string;
  let client: PromptClient;

  beforeEach(async () => {
    setConfigOverrides({ checkpoints: false });
    storageDir = await mkdtemp(path.join(os.tmpdir(), "iflow-stop-card-"));
    panel = new ChatPanel(makeContext(storageDir), { workspaceRoot: here, watchers: makeWatchers() });
    p = panel as unknown as Internals;
    client = {
      cancel: vi.fn<(id: string) => void>(),
      prompt: vi.fn<(req: unknown, timeoutMs?: number) => Promise<{ stopReason: string }>>(async () => ({ stopReason: "end_turn" })),
    };
    p.client = client;
    p.ensureClient = async () => client;
    p.persistActiveTranscript = async () => {};
    p.touchActiveSession = async () => {};
    p.maybeGenerateAiTitle = async () => {};
    p.store.sessionStarted({ sessionId: "stop-card-session" });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await panel.dispose();
    await rm(storageDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });

  it("提问待答时点停止：卡片清除，pending promise 以空答案结清", async () => {
    p.store.userPrompt("run something"); // status → streaming（停止按钮可见）
    const pending = p.userQuestionsFromAgent(questionRequest);
    await flush();
    expect(p.store.getState().pendingQuestions).not.toBeNull();
    expect(p.pendingQuestions.size).toBe(1);

    await p.handleWebviewMessage({ type: "cancel" });
    await flush();

    await expect(pending).resolves.toEqual({ answers: {} });
    expect(p.pendingQuestions.size).toBe(0);
    // 这就是 BUG：promise 结清了，卡片却留在 state 里，webview 一直显示。
    expect(p.store.getState().pendingQuestions).toBeNull();
  });

  it("审批卡（legacy slot）待批时点停止：卡片同样收回", async () => {
    p.store.userPrompt("run something");
    p.store.getState().pendingApproval = legacyApproval;
    expect(p.store.getState().pendingApproval).not.toBeNull();

    await p.handleWebviewMessage({ type: "cancel" });
    await flush();

    expect(p.store.getState().pendingApproval).toBeNull();
  });

  it("正常回答：卡片清除且答案原样回传，不触发停止语义", async () => {
    p.store.userPrompt("run something");
    const pending = p.userQuestionsFromAgent(questionRequest);
    await flush();
    const id = p.store.getState().pendingQuestions!.id;

    p.handleQuestionAnswers(id, { framework: "react" });
    await flush();

    await expect(pending).resolves.toEqual({ answers: { framework: "react" } });
    expect(p.store.getState().pendingQuestions).toBeNull();
    expect(p.pendingQuestions.size).toBe(0);
    expect(client.cancel).not.toHaveBeenCalled();
  });

  it("停止后下一轮：状态回到 idle，可再次提问并回答，卡片不残留", async () => {
    let releaseFirst!: (value: { stopReason: string }) => void;
    client.prompt.mockImplementationOnce(
      () => new Promise<{ stopReason: string }>((resolve) => { releaseFirst = resolve; }),
    );
    const firstTurn = p.handleWebviewMessage({ type: "sendPrompt", text: "first turn" });
    await flush();
    expect(p.store.getState().status).toBe("streaming");

    const firstQuestion = p.userQuestionsFromAgent(questionRequest);
    await flush();
    expect(p.store.getState().pendingQuestions).not.toBeNull();

    await p.handleWebviewMessage({ type: "cancel" });
    await expect(firstQuestion).resolves.toEqual({ answers: {} });
    expect(p.store.getState().pendingQuestions).toBeNull();
    // 提问在飞时点停止：CLI 也真的收到一次 session/cancel。
    expect(client.cancel).toHaveBeenCalledExactlyOnceWith("stop-card-session");
    releaseFirst({ stopReason: "cancelled" });
    await firstTurn;
    await flush();
    expect(p.store.getState().status).toBe("idle");
    expect(p.store.getState().stopReason).toBe("cancelled");

    // 下一轮正常发消息：不复用上一轮的 cancelSeen / pending 状态。
    client.prompt.mockImplementationOnce(async () => ({ stopReason: "cancelled" }));
    void p.handleWebviewMessage({ type: "sendPrompt", text: "second turn" });
    for (let i = 0; i < 5; i++) await flush();
    // 下一轮真的到达 CLI 并落定（最小宿主替身里 end_turn 的收尾家务依赖
    // 未接线的服务，所以用同样合法的 cancelled 结局验证链路可继续）。
    expect(client.prompt).toHaveBeenCalledTimes(2);
    expect(p.store.getState().status).toBe("idle");

    // 下一轮重新触发提问：新卡可以正常回答并收回。
    const secondQuestion = p.userQuestionsFromAgent(questionRequest);
    await flush();
    const id = p.store.getState().pendingQuestions!.id;
    p.handleQuestionAnswers(id, { framework: "vue" });
    await expect(secondQuestion).resolves.toEqual({ answers: { framework: "vue" } });
    expect(p.store.getState().pendingQuestions).toBeNull();
    expect(p.pendingQuestions.size).toBe(0);
  });
});

describe("提问卡超时路径不受停止修复影响", () => {
  let panel: ChatPanel;
  let p: Internals;
  let storageDir: string;

  beforeEach(async () => {
    vi.useFakeTimers();
    setConfigOverrides({ checkpoints: false });
    storageDir = await mkdtemp(path.join(os.tmpdir(), "iflow-stop-card-timeout-"));
    panel = new ChatPanel(makeContext(storageDir), { workspaceRoot: here, watchers: makeWatchers() });
    p = panel as unknown as Internals;
    p.client = { cancel: vi.fn(), prompt: vi.fn(async () => ({ stopReason: "end_turn" })) };
    p.store.sessionStarted({ sessionId: "stop-card-session" });
    p.store.userPrompt("run something");
  });

  afterEach(async () => {
    vi.useRealTimers();
    await panel.dispose();
    await rm(storageDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });

  it("超时：按未回答结清 promise 并清除卡片，不误触停止链路", async () => {
    const pending = p.userQuestionsFromAgent(questionRequest);
    expect(p.store.getState().pendingQuestions).not.toBeNull();

    await vi.advanceTimersByTimeAsync(5 * 60_000);

    await expect(pending).resolves.toEqual({ answers: {} });
    expect(p.store.getState().pendingQuestions).toBeNull();
    expect(p.pendingQuestions.size).toBe(0);
    expect(p.client!.cancel).not.toHaveBeenCalled();
  });
});