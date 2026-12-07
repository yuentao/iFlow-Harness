import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as vscode from "vscode";
import type * as Vscode from "vscode";
import { ChatPanel } from "../src/panel/panel.js";
import { activate, deactivate } from "../src/extension.js";

/** Minimal context: ChatPanel's constructor only needs storage-ish fields. */
function makeContext(): Vscode.ExtensionContext {
  const state = {
    get: () => undefined,
    update: () => Promise.resolve(),
    keys: () => [] as string[],
    delete: () => Promise.resolve(),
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
    extensionUri: { fsPath: process.cwd() },
    extensionPath: process.cwd(),
    extensionMode: 3,
    logPath: process.cwd(),
    storageUri: { fsPath: process.cwd() },
    globalStorageUri: { fsPath: process.cwd() },
    storagePath: process.cwd(),
    globalStoragePath: process.cwd(),
    asAbsolutePath: (p: string) => path.join(process.cwd(), p),
  } as unknown as Vscode.ExtensionContext;
}

/** Build a panel shell without running the (VSCode-heavy) constructor. */
function panelWithBroker(
  awaitMcpReady: () => Promise<void>,
  warn: (message: string) => void,
): ChatPanel {
  const panel = Object.create(ChatPanel.prototype) as unknown as {
    _superHost: unknown;
    log: { warn: (message: string) => void };
  };
  panel._superHost = { awaitMcpReady };
  panel.log = { warn };
  return panel as unknown as ChatPanel;
}

const commandApi = vscode.commands as unknown as Record<string, unknown>;
const windowApi = vscode.window as unknown as Record<string, unknown>;
const vscodeApi = vscode as unknown as Record<string, unknown>;
const originalRegisterCommand = commandApi.registerCommand;
const originalRegisterUriHandler = windowApi.registerUriHandler;
const originalChat = vscodeApi.chat;
afterEach(() => {
  commandApi.registerCommand = originalRegisterCommand;
  windowApi.registerUriHandler = originalRegisterUriHandler;
  vscodeApi.chat = originalChat;
  vi.restoreAllMocks();
});

describe("extension · 激活期 MCP broker 预热", () => {
  it("warmMcpBroker 是 fire-and-forget：预热永不 settle 也立即返回", () => {
    const panel = panelWithBroker(() => new Promise<void>(() => {}), () => {});
    const started = Date.now();
    expect(panel.warmMcpBroker()).toBeUndefined();
    expect(Date.now() - started).toBeLessThan(100);
  });

  it("预热失败只记日志、不抛到激活链", async () => {
    const warns: string[] = [];
    const panel = panelWithBroker(
      () => Promise.reject(new Error("broker exploded")),
      (message) => warns.push(message),
    );
    expect(() => panel.warmMcpBroker()).not.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(warns.some((message) => message.includes("broker exploded"))).toBe(true);
  });

  it("activate() 在 warmStart 之后触发预热，且不等待预热完成", async () => {
    // Stub 的 commands/window 只有部分激活期入口，这里临时补齐缺失的两个。
    commandApi.registerCommand = () => ({ dispose: () => {} });
    windowApi.registerUriHandler = () => ({ dispose: () => {} });
    vscodeApi.chat = {
      createChatParticipant: () => ({ iconPath: undefined, dispose: () => {} }),
    };
    const calls: string[] = [];
    vi.spyOn(ChatPanel.prototype, "warmStart").mockImplementation(() => {
      calls.push("warmStart");
    });
    vi.spyOn(ChatPanel.prototype, "warmMcpBroker").mockImplementation(() => {
      calls.push("warmMcpBroker");
    });
    vi.spyOn(ChatPanel.prototype, "prefetchSuperWorkspace").mockImplementation(() => {});
    vi.spyOn(ChatPanel.prototype, "sweepStaleAttachments").mockImplementation(() => {});
    vi.spyOn(ChatPanel.prototype, "openEditorTab").mockImplementation(() => {});

    try {
      activate(makeContext());
      expect(calls).toEqual(["warmStart", "warmMcpBroker"]);
    } finally {
      await deactivate();
    }
  });
});
