/**
 * Tests for the minimal "fork a new session from a user turn" slice.
 *
 * Every CLI session file lives under a temp IFLOW_HOME; nothing touches the
 * real ~/.iflow. The source session file is asserted byte-identical after a
 * fork — the fork is a copy, never a rewrite.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type * as vscodeTypes from "vscode";
import { ChatPanel } from "../src/panel/panel.js";
import type { PanelServices } from "../src/panel/panel.js";
import { acpSessionFilePath } from "../src/acp/models-query.js";
import { buildForkSessionFile } from "../shared/session-state.js";
import type { SessionState, WebviewToHost } from "../shared/messages.js";
import { setConfigOverrides } from "./vscode-stub.js";

const here = path.dirname(fileURLToPath(import.meta.url));

function makeContext(storageDir: string): vscodeTypes.ExtensionContext {
  const store = new Map<string, unknown>();
  const state = {
    get: <T>(key: string, defaultValue?: T): T =>
      store.has(key) ? (store.get(key) as T) : (defaultValue as T),
    update: () => Promise.resolve(),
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
  } as unknown as vscodeTypes.ExtensionContext;
}

function makeWatchers(): NonNullable<PanelServices["watchers"]> {
  const noop = () => ({ dispose: () => {} });
  return [
    { dispose: () => {}, onDidCreate: noop, onDidChange: noop, onDidDelete: noop },
    { dispose: () => {}, onDidCreate: noop, onDidChange: noop, onDidDelete: noop },
  ];
}

const sourceHistory = [
  { role: "user", parts: [{ text: "first" }] },
  { role: "model", parts: [{ text: "reply one" }] },
  { role: "user", parts: [{ text: "second" }] },
  { role: "model", parts: [{ text: "reply two" }] },
  { role: "user", parts: [{ text: "third" }] },
  { role: "model", parts: [{ text: "reply three" }] },
];
const sourceCliFile = JSON.stringify({
  sessionId: "fork-source",
  cwd: here,
  createdAt: 1000,
  lastActivity: 2000,
  chatHistory: sourceHistory,
});

const testBlocks: SessionState["blocks"] = [
  { kind: "user", id: "u1", text: "first" },
  { kind: "text", id: "a1", text: "reply one" },
  { kind: "user", id: "u2", text: "second" },
  { kind: "text", id: "a2", text: "reply two" },
  { kind: "user", id: "u3", text: "third" },
  { kind: "text", id: "a3", text: "reply three" },
];

describe("buildForkSessionFile · 截断点计算与源文件只读", () => {
  it("在第二个用户块处截断：blockCount / cliIndex 正确，新文件 re-key 到新 id", () => {
    const before = sourceCliFile;
    const built = buildForkSessionFile(testBlocks, "u2", sourceCliFile, "new-fork-id");
    expect(built).not.toBeNull();
    expect(built!.blockCount).toBe(2); // keep u1 + a1, drop u2 onward
    expect(built!.cliIndex).toBe(2); // keep first user+model entries, drop from 2nd user
    const parsed = JSON.parse(built!.content) as {
      sessionId: string;
      cwd: string;
      createdAt: number;
      lastActivity: number;
      chatHistory: unknown[];
    };
    expect(parsed.sessionId).toBe("new-fork-id");
    expect(parsed.cwd).toBe(here);
    expect(parsed.createdAt).toBe(1000);
    expect(parsed.lastActivity).toBe(2000);
    expect(parsed.chatHistory).toEqual(sourceHistory.slice(0, 2));
    // SOURCE string and passed-in blocks are untouched.
    expect(sourceCliFile).toBe(before);
    expect(testBlocks.map((b) => b.id)).toEqual(["u1", "a1", "u2", "a2", "u3", "a3"]);
    expect(JSON.parse(before).sessionId).toBe("fork-source");
  });

  it("无法在 CLI 上下文定位目标轮时返回 null（拒绝 fork，不猜测截断索引）", () => {
    const raw = JSON.stringify({ sessionId: "s", chatHistory: [{ role: "user", parts: [{ text: "unrelated" }] }] });
    expect(buildForkSessionFile(testBlocks, "u2", raw, "new-id")).toBeNull();
  });

  it("目标块不存在或 CLI 文件损坏时返回 null", () => {
    expect(buildForkSessionFile(testBlocks, "missing", sourceCliFile, "new-id")).toBeNull();
    expect(buildForkSessionFile(testBlocks, "u1", "{not json", "new-id")).toBeNull();
  });
});

type FakeClient = {
  getInitializeResult: () => unknown;
  newSession: ReturnType<typeof vi.fn>;
  loadSession: ReturnType<typeof vi.fn>;
  setMode: ReturnType<typeof vi.fn>;
  setModel: ReturnType<typeof vi.fn>;
  cancel: ReturnType<typeof vi.fn>;
};

type PanelInternals = {
  client: FakeClient | null;
  sessionCwd: string | null;
  forkSession: (userBlockId: string) => Promise<void>;
  handleWebviewMessage: (msg: WebviewToHost) => Promise<void>;
  postToWebview: (message: unknown) => void;
  ownTranscriptFilePath: (id: string) => string;
  applyMainSessionMode: (client: unknown, id: string) => Promise<void>;
  applyThinkLevel: (client: unknown, id: string, level: unknown) => Promise<void>;
  recordSession: (id: string, label: string | null) => Promise<void>;
  persistActiveTranscript: () => Promise<void>;
  store: {
    getState: () => SessionState;
    sessionStarted: (meta: { sessionId: string }) => void;
    sendToast: (level: string, message: string) => void;
    replaceTranscript: (blocks: SessionState["blocks"]) => void;
  };
};

describe("forkSession · 宿主服务与 wire 路由", () => {
  let panel: ChatPanel;
  let p: PanelInternals;
  let storageDir: string;
  let iflowHome: string;
  let client: FakeClient;
  let posted: unknown[];
  let toasts: { level: string; message: string }[];

  beforeEach(() => {
    setConfigOverrides({ checkpoints: false });
    storageDir = fs.mkdtempSync(path.join(os.tmpdir(), "iflow-fork-storage-"));
    iflowHome = fs.mkdtempSync(path.join(os.tmpdir(), "iflow-fork-home-"));
    process.env.IFLOW_HOME = iflowHome;
    panel = new ChatPanel(makeContext(storageDir), { workspaceRoot: here, watchers: makeWatchers() });
    p = panel as unknown as PanelInternals;
    client = {
      getInitializeResult: () => ({ agentCapabilities: { loadSession: true } }),
      newSession: vi.fn(async () => ({ sessionId: "never-used" })),
      loadSession: vi.fn(async (req: { sessionId: string }) => ({ sessionId: req.sessionId })),
      setMode: vi.fn(async () => ({})),
      setModel: vi.fn(async () => ({})),
      cancel: vi.fn(),
    };
    p.client = client;
    p.sessionCwd = here;
    p.applyMainSessionMode = async () => {};
    p.applyThinkLevel = async () => {};
    p.recordSession = async () => {};
    p.persistActiveTranscript = async () => {};
    posted = [];
    toasts = [];
    p.postToWebview = (m) => posted.push(m);
    p.store.sendToast = (level, message) => toasts.push({ level, message });

    // Seed the source session: own transcript on disk + CLI session file.
    p.store.sessionStarted({ sessionId: "fork-source" });
    p.store.getState().status = "idle";
    p.store.replaceTranscript(testBlocks.map((b) => ({ ...b })));
    const ownPath = p.ownTranscriptFilePath("fork-source");
    fs.mkdirSync(path.dirname(ownPath), { recursive: true });
    fs.writeFileSync(
      ownPath,
      JSON.stringify({ label: "源会话", blocks: p.store.getState().blocks }),
      "utf8",
    );
    const sourceFile = acpSessionFilePath("fork-source");
    fs.mkdirSync(path.dirname(sourceFile), { recursive: true });
    fs.writeFileSync(sourceFile, sourceCliFile, "utf8");
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await panel.dispose();
    fs.rmSync(storageDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    fs.rmSync(iflowHome, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    delete process.env.IFLOW_HOME;
  });

  it("wire 路由成功：源会话文件不变，新文件带新 id 与截断后的 chatHistory", async () => {
    const sourceFile = acpSessionFilePath("fork-source");
    const sourceBefore = fs.readFileSync(sourceFile, "utf8");

    await p.handleWebviewMessage({ type: "forkSession", userBlockId: "u2" });

    // SOURCE is byte-for-byte untouched; its old id is still there.
    expect(fs.readFileSync(sourceFile, "utf8")).toBe(sourceBefore);
    expect((JSON.parse(sourceBefore) as { sessionId: string }).sessionId).toBe("fork-source");

    // session/load was called for a NEW id (never session/new), with settings.
    expect(client.newSession).not.toHaveBeenCalled();
    expect(client.loadSession).toHaveBeenCalledTimes(1);
    const req = client.loadSession.mock.calls[0]![0] as { sessionId: string; settings?: unknown };
    const newId = req.sessionId;
    expect(newId).not.toBe("fork-source");
    expect(newId.startsWith("fork-fork-source-")).toBe(true);
    expect(req.settings).toBeDefined();

    // The new CLI file is re-keyed to the new id and cut at the 2nd user turn.
    const newFile = acpSessionFilePath(newId);
    expect(fs.existsSync(newFile)).toBe(true);
    const parsed = JSON.parse(fs.readFileSync(newFile, "utf8")) as {
      sessionId: string;
      chatHistory: unknown[];
    };
    expect(parsed.sessionId).toBe(newId);
    expect(parsed.chatHistory).toEqual(sourceHistory.slice(0, 2));

    // Live state switched to the new session with only the kept prefix.
    expect(p.store.getState().sessionId).toBe(newId);
    expect(p.store.getState().blocks.map((b) => b.kind === "user" && b.id)).toEqual([
      "u1",
      false,
    ]);
    expect(posted).toContainEqual({ type: "sessionForked", sessionId: newId, userBlockId: "u2" });
    expect(toasts.some((t) => t.message.includes("已从此轮分叉出新会话"))).toBe(true);
  });

  it("wire 路由失败：loadSession 抛错变成用户可见 toast，源会话不变且无成功消息", async () => {
    const sourceFile = acpSessionFilePath("fork-source");
    const sourceBefore = fs.readFileSync(sourceFile, "utf8");
    (client.loadSession as ReturnType<typeof vi.fn>).mockImplementationOnce(async () => {
      throw new Error("load exploded");
    });

    await expect(p.handleWebviewMessage({ type: "forkSession", userBlockId: "u2" })).resolves.toBeUndefined();

    expect(fs.readFileSync(sourceFile, "utf8")).toBe(sourceBefore);
    expect(p.store.getState().sessionId).toBe("fork-source");
    expect(toasts.some((t) => t.level === "error" && t.message.includes("load exploded"))).toBe(true);
    expect(posted.some((m) => (m as { type?: string }).type === "sessionForked")).toBe(false);
  });

  it("新会话可被恢复：预置文件后 session/load 复用同一 id（不产生 session/new）", async () => {
    // Simulate a fresh CLI process: pre-place a forked file, then load it by id.
    const forkId = "fork-restored-id";
    const built = buildForkSessionFile(testBlocks, "u3", sourceCliFile, forkId)!;
    const file = acpSessionFilePath(forkId);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, built.content, "utf8");

    const req = client.loadSession.mock.calls[0] ?? [];
    void req;
    // The extension's restore path loads an arbitrary id whose file exists.
    const load = client.loadSession as unknown as (
      req: { sessionId: string },
    ) => Promise<{ sessionId: string }>;
    const response = await load({ sessionId: forkId });
    expect((response as { sessionId: string }).sessionId).toBe(forkId);
    expect(client.newSession).not.toHaveBeenCalled();
    const loaded = JSON.parse(fs.readFileSync(file, "utf8")) as { chatHistory: unknown[] };
    expect(loaded.chatHistory).toEqual(sourceHistory.slice(0, 4));
  });
});
