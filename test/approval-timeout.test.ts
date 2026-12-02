import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import path from "node:path";
import os from "node:os";
import { mkdtemp, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { ChatPanel, rejectPermissionRequest } from "../src/panel/panel.js";
import type { PanelServices } from "../src/panel/panel.js";
import type { RequestPermissionRequest, UserQuestionsRequest, UserQuestionsResponse } from "../src/acp/protocol.js";
import type * as vscode from "vscode";

const here = path.dirname(fileURLToPath(import.meta.url));

function makeContext(storageDir: string): vscode.ExtensionContext {
  const store = new Map<string, unknown>();
  const state = {
    get: <T>(key: string, defaultValue?: T): T => (store.has(key) ? (store.get(key) as T) : (defaultValue as T)),
    update: (key: string, value: unknown) => {
      store.set(key, value);
      return Promise.resolve();
    },
    keys: () => [...store.keys()],
    delete: (key: string) => {
      store.delete(key);
      return Promise.resolve();
    },
  };
  return {
    subscriptions: [],
    secrets: {
      get: () => Promise.resolve(undefined),
      store: () => Promise.resolve(),
      delete: () => Promise.resolve(),
    },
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

type PanelInternals = {
  client: { cancel: (sessionId: string) => void } | null;
  onSessionUpdate: (n: unknown) => void;
  store: {
    getState: () => {
      status: string;
      sessionId: string;
      errorMessage: string | null;
      pendingQuestions: unknown;
    };
    sessionStarted: (meta: { sessionId: string }) => void;
    userPrompt: (text: string) => void;
    promptCompleted: (stopReason: string) => void;
  };
  userQuestionsFromAgent: (req: UserQuestionsRequest) => Promise<UserQuestionsResponse>;
  /** Pending-slot maps are surfaced only so tests can prove a timed-out card leaves no residue. */
  pendingQuestions: Map<string, unknown>;
};

const APPROVAL_TIMEOUT_MS = 5 * 60_000;
const POST_REJECTION_IDLE_MS = 120_000;

function permissionRequest(options: RequestPermissionRequest["options"]): RequestPermissionRequest {
  return {
    sessionId: "timeout-session",
    toolCall: {
      toolCallId: "tool-1",
      toolName: "run_shell_command",
      title: "echo hi",
      kind: "execute",
      locations: [],
    },
    options,
  };
}

const questionRequest: UserQuestionsRequest = {
  sessionId: "timeout-session",
  questions: [
    { header: "framework", question: "Which framework?", options: [], multiSelect: false },
  ],
};

/**
 * 主会话的审批卡 UI 链路已下线（4 个工具都不触发 session/request_permission，
 * super-agent 由 autoApproveSuperAgentTool 直接放行）。未被自动放行的权限请求
 * 必须安全默认拒绝：只用 agent 真实提供的 reject optionId，绝不伪造；
 * 没有 reject 选项时回 cancelled。
 */
describe("非自动放行的权限请求安全拒绝", () => {
  it("优先用 agent 真实提供的 reject_once optionId，绝不伪造", () => {
    const response = rejectPermissionRequest(
      permissionRequest([
        { optionId: "proceed_once", name: "Allow", kind: "allow_once" },
        { optionId: "cancel", name: "Reject", kind: "reject_once" },
      ]),
    );
    expect(response).toEqual({ outcome: { outcome: "selected", optionId: "cancel" } });
  });

  it("没有 reject_once 时用任意真实 reject 选项", () => {
    const response = rejectPermissionRequest(
      permissionRequest([
        { optionId: "allow-once", name: "Allow", kind: "allow_once" },
        { optionId: "reject-always", name: "Always reject", kind: "reject_always" },
      ]),
    );
    expect(response).toEqual({ outcome: { outcome: "selected", optionId: "reject-always" } });
  });

  it("只有 allow 选项时回 cancelled，绝不选中 allow 或伪造 optionId", () => {
    const response = rejectPermissionRequest(
      permissionRequest([
        { optionId: "proceed_once", name: "Allow", kind: "allow_once" },
        { optionId: "proceed_always", name: "Always allow", kind: "allow_always" },
      ]),
    );
    expect(response).toEqual({ outcome: { outcome: "cancelled" } });
  });

  it("没有任何选项时回 cancelled", () => {
    expect(rejectPermissionRequest(permissionRequest([]))).toEqual({ outcome: { outcome: "cancelled" } });
  });
});

/**
 * 提问卡仍是活路径：超时按「未回答」继续，并共用 post-rejection watchdog，
 * 避免 CLI 在宿主拒绝后长时间无响应时把面板永久卡在「正在生成」。
 */
describe("提问卡超时与共享 watchdog", () => {
  let panel: ChatPanel;
  let p: PanelInternals;
  let storageDir: string;

  beforeEach(async () => {
    vi.useFakeTimers();
    storageDir = await mkdtemp(path.join(os.tmpdir(), "iflow-approval-timeout-storage-"));
    panel = new ChatPanel(makeContext(storageDir), { workspaceRoot: here, watchers: makeWatchers() });
    p = panel as unknown as PanelInternals;
    p.client = { cancel: vi.fn() };
    p.store.sessionStarted({ sessionId: "timeout-session" });
    p.store.userPrompt("run something"); // status → streaming (the in-flight turn)
  });

  afterEach(async () => {
    vi.useRealTimers();
    await panel.dispose();
    await rm(storageDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });

  it("answers a timed-out question card as unanswered, clears its slot and keeps the turn streaming", async () => {
    const pending = p.userQuestionsFromAgent(questionRequest);
    expect(p.pendingQuestions.size).toBe(1);
    expect(p.store.getState().pendingQuestions).not.toBeNull();
    vi.advanceTimersByTime(APPROVAL_TIMEOUT_MS);
    // An unanswered question must unblock the agent with an empty answer map —
    // that wire response is what stops the CLI waiting forever on the tool.
    await expect(pending).resolves.toEqual({ answers: {} });
    expect(p.pendingQuestions.size).toBe(0);
    expect(p.store.getState().pendingQuestions).toBeNull();
    expect(p.store.getState().status).toBe("streaming");
  });

  it("cancels the dead turn when the follow-up after a question timeout stays silent", async () => {
    const pending = p.userQuestionsFromAgent(questionRequest);
    vi.advanceTimersByTime(APPROVAL_TIMEOUT_MS);
    await pending;
    vi.advanceTimersByTime(POST_REJECTION_IDLE_MS);
    expect(p.client!.cancel).toHaveBeenCalledWith("timeout-session");
    expect(p.store.getState().status).toBe("error");
    expect(p.store.getState().errorMessage).toContain("已自动中断本轮");
  });

  it("disarms the question-timeout watchdog once the follow-up turn produces output", async () => {
    const pending = p.userQuestionsFromAgent(questionRequest);
    vi.advanceTimersByTime(APPROVAL_TIMEOUT_MS);
    await pending;
    p.onSessionUpdate({
      sessionId: "timeout-session",
      update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "已按未回答继续" } },
    });
    vi.advanceTimersByTime(POST_REJECTION_IDLE_MS);
    expect(p.client!.cancel).not.toHaveBeenCalled();
    expect(p.store.getState().status).toBe("streaming");
  });
});
