import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import path from "node:path";
import os from "node:os";
import { mkdtemp, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import * as vscode from "vscode";
import { setConfigOverrides } from "./vscode-stub.js";
import { ChatPanel } from "../src/panel/panel.js";
import type { PanelServices } from "../src/panel/panel.js";
import type * as vscodeTypes from "vscode";

const here = path.dirname(fileURLToPath(import.meta.url));

function makeContext(storageDir: string): vscodeTypes.ExtensionContext {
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
  } as unknown as vscodeTypes.ExtensionContext;
}

function makeWatchers(): NonNullable<PanelServices["watchers"]> {
  const noop = () => ({ dispose: () => {} });
  return [
    { dispose: () => {}, onDidCreate: noop, onDidChange: noop, onDidDelete: noop },
    { dispose: () => {}, onDidCreate: noop, onDidChange: noop, onDidDelete: noop },
  ];
}

/**
 * PanelServices.osNotify test hook: whether the native toast transport "fires".
 * Default false → the in-IDE showInformationMessage fallback is exercised; true
 * covers the native path (macOS terminal-notifier / Windows SnoreToast). The
 * real transport would pop a system toast on the suite's machine, so it is
 * never spawned here — its wiring is pinned via this injection.
 */
let nativeFired = false;

/** Toast delivery is async (native attempt → fallback), so tests must drain
 * the microtask queue before asserting a toast landed. Fixed hop count beats
 * vitest-internal timer APIs for determinism. */
async function flushToastDelivery(): Promise<void> {
  for (let hop = 0; hop < 10; hop += 1) await Promise.resolve();
}

type PanelInternals = {
  panelVisible: boolean;
  onSessionUpdate: (n: unknown) => void;
  regenerate: () => Promise<void>;
  postSound: (kind: "done" | "error" | "child") => void;
  promptWithRetry: (client: unknown, sessionId: string, prompt: unknown) => Promise<{ stopReason: string }>;
  ensureClient: () => Promise<unknown>;
  persistActiveTranscript: () => Promise<void>;
  touchActiveSession: () => Promise<void>;
  openEditorTab: () => void;
  store: {
    getState: () => { sessionId: string | null };
    sessionStarted: (meta: { sessionId: string }) => void;
    userPrompt: (text: string) => void;
    promptCompleted: (stopReason: string) => void;
    replaceState: (state: unknown) => void;
  };
};

function toolUpdate(status: string, title?: string, initial = false, toolName?: string): unknown {
  return {
    sessionId: "notify-session",
    update: {
      sessionUpdate: initial ? "tool_call" : "tool_call_update",
      toolCallId: "long-1",
      kind: "execute",
      status,
      ...(title !== undefined ? { title } : {}),
      ...(toolName !== undefined ? { toolName } : {}),
      content: [],
      locations: [],
    },
  };
}

/**
 * M1 P0-5 host wiring (roadmap: OS notifications gated on setting × panel
 * visibility × window focus × throttle). The pure gate itself is pinned in
 * notifications.test.ts; these cover what the gate alone cannot: the
 * completion-cue policy on turn end (the chime is universal — only
 * `iflow.soundFeedback` gates it — while the turnDone toast is additive per
 * its own gate; the regenerate path shares the sendPrompt policy), and the
 * removal of the mid-turn long-tool trigger (a tool terminal is never the
 * turn's terminal — screenshot 2026-10-15).
 */
describe("ChatPanel OS notifications (P0-5 wiring)", () => {
  let panel: ChatPanel;
  let p: PanelInternals;
  let infoMessage: ReturnType<typeof vi.spyOn>;
  let storageDir: string;

  beforeEach(async () => {
    vi.useFakeTimers();
    nativeFired = false;
    (vscode.window as unknown as { state: { focused: boolean } }).state.focused = false;
    infoMessage = vi.spyOn(vscode.window, "showInformationMessage").mockResolvedValue(undefined as never);
    setConfigOverrides({ osNotifications: "all" });
    storageDir = await mkdtemp(path.join(os.tmpdir(), "iflow-os-notify-storage-"));
    panel = new ChatPanel(makeContext(storageDir), { workspaceRoot: here, watchers: makeWatchers(), osNotify: async () => nativeFired });
    p = panel as unknown as PanelInternals;
    p.store.sessionStarted({ sessionId: "notify-session" });
    p.panelVisible = false;
    // Keep the turn-completion tests off the real CLI and off disk.
    p.ensureClient = async () => ({});
    p.promptWithRetry = async () => ({ stopReason: "end_turn" });
    p.persistActiveTranscript = async () => {};
    p.touchActiveSession = async () => {};
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    await panel.dispose();
    await rm(storageDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });

  it("regenerate completion notifies AND chimes when the user is away (cues are additive)", async () => {
    p.store.userPrompt("再试一次");
    p.store.promptCompleted("end_turn"); // back to idle — regenerate's gate
    const sound = vi.spyOn(p, "postSound");
    await p.regenerate();
    expect(infoMessage).toHaveBeenCalledTimes(1);
    expect(String(infoMessage.mock.calls[0]![0])).toContain("已完成本轮回复");
    // The chime is universal again (2026-10-13 restore): the toast no longer
    // suppresses it — an away user gets both channels.
    expect(sound).toHaveBeenCalledWith("done");
  });

  it("regenerate completion chimes without a toast while its window stays focused", async () => {
    (vscode.window as unknown as { state: { focused: boolean } }).state.focused = true;
    p.store.userPrompt("再试一次");
    p.store.promptCompleted("end_turn");
    const sound = vi.spyOn(p, "postSound");
    await p.regenerate();
    expect(infoMessage).not.toHaveBeenCalled();
    expect(sound).toHaveBeenCalledWith("done");
  });

  it("regenerate completion chimes while the user watches the focused visible panel", async () => {
    // User report 2026-10-13: the completion chime "vanished" — the watching
    // gate silenced exactly this state, which is where users sit at turn end.
    (vscode.window as unknown as { state: { focused: boolean } }).state.focused = true;
    p.panelVisible = true;
    p.store.userPrompt("再试一次");
    p.store.promptCompleted("end_turn");
    const sound = vi.spyOn(p, "postSound");
    await p.regenerate();
    expect(infoMessage).not.toHaveBeenCalled();
    expect(sound).toHaveBeenCalledWith("done");
  });

  it("a long execute tool finishing mid-turn never notifies — its terminal is not the turn's", async () => {
    // User screenshot 2026-10-15: 「长任务已完成（运行 50 秒）：Shell」 while the
    // panel still showed 正在生成 — the 2026-10-13 fix only excluded `task`,
    // but ANY tool terminal lands mid-turn (the agent keeps going), so the
    // whole longTool trigger is gone. Real completion is turnDone only.
    p.onSessionUpdate(toolUpdate("in_progress", "npm run build", true));
    p.panelVisible = false;
    vi.advanceTimersByTime(31_000);
    p.onSessionUpdate(toolUpdate("completed"));
    await flushToastDelivery();
    expect(infoMessage).not.toHaveBeenCalled();
  });

  it("a failed mid-turn tool never notifies either", async () => {
    p.onSessionUpdate(toolUpdate("in_progress", "npm run build", true));
    vi.advanceTimersByTime(31_000);
    p.onSessionUpdate(toolUpdate("failed"));
    await flushToastDelivery();
    expect(infoMessage).not.toHaveBeenCalled();
  });

  it("a native toast suppresses the in-IDE duplicate (fallback is fallback-only)", async () => {
    // The transport policy is shared by every cue: when the native path fires,
    // the showInformationMessage fallback must not also pop a duplicate.
    nativeFired = true;
    p.store.userPrompt("再试一次");
    p.store.promptCompleted("end_turn");
    await p.regenerate();
    await flushToastDelivery();
    expect(infoMessage).not.toHaveBeenCalled();
  });

  it("a duplicate turnDone swallowed by the content cooldown leaves no lone chime", async () => {
    // 用户实测 2026-11-15：偶尔突然响铃，界面上却没有任何通知。away 状态下
    // 每一轮完成的文案都是同一句「iFlow 已完成本轮回复」，60s 内容冷却把它
    // 吞掉之后，铃声若照响就只剩噪声 —— 铃声必须伴随一个用户能感知的信号。
    p.store.userPrompt("第一次");
    p.store.promptCompleted("end_turn");
    const sound = vi.spyOn(p, "postSound");
    await p.regenerate();
    expect(infoMessage).toHaveBeenCalledTimes(1);
    expect(sound).toHaveBeenCalledWith("done");

    // 6s 后同一轮再来一次：过了 5s 同类节流，仍在 60s 内容冷却窗口内。
    vi.advanceTimersByTime(6_000);
    p.store.userPrompt("第二次");
    p.store.promptCompleted("end_turn");
    sound.mockClear();
    await p.regenerate();
    expect(infoMessage).toHaveBeenCalledTimes(1); // 没有第二条通知
    expect(sound).not.toHaveBeenCalled(); // 也没有孤零零的一声铃
  });

  it("still chimes when the user turned system notifications off (the chime is the only cue)", async () => {
    setConfigOverrides({ osNotifications: "off" });
    p.store.userPrompt("再试一次");
    p.store.promptCompleted("end_turn");
    const sound = vi.spyOn(p, "postSound");
    await p.regenerate();
    expect(infoMessage).not.toHaveBeenCalled();
    expect(sound).toHaveBeenCalledWith("done");
  });

  it("a failed turn earns no toast — the banner and the error chime carry it", async () => {
    // Policy 2026-10-16 (user restated): OS reminders exist only for the
    // blocking-card triggers — question/approval card displayed — plus turn
    // completion. A failed turn keeps its in-panel banner (markError) + the
    // error chime, but never announces itself through the system toast.
    p.store.userPrompt("触发失败");
    p.store.promptCompleted("end_turn"); // idle gate for regenerate
    p.promptWithRetry = async () => {
      throw new Error("boom");
    };
    const sound = vi.spyOn(p, "postSound");
    await p.regenerate();
    expect(infoMessage).not.toHaveBeenCalled();
    expect(sound).toHaveBeenCalledWith("error");
  });
});
