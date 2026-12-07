import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type * as vscodeTypes from "vscode";

/** Capture every internal completion prompt without touching the network. */
const captured: string[] = [];
vi.mock("../src/acp/internal-completion.js", () => ({
  createInternalCompletion: () => async (prompt: string) => {
    captured.push(prompt);
    return { text: '{"ok":true}', reason: "complete" };
  },
}));

import { ChatPanel, withStrictInternalHint } from "../src/panel/panel.js";
import type { PanelServices } from "../src/panel/panel.js";
import { setConfigOverrides } from "./vscode-stub.js";
import { EFFICIENCY_STRICT_INTERNAL_HINT } from "../prompts/index.js";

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

type Internals = {
  store: { sessionMeta: (m: { currentModelId?: string }) => void };
  resolveWorkspaceHandshakeCreds: () => Promise<unknown>;
  completeInternalPrompt: (
    text: string,
    timeoutMs: number,
    idleMs: number,
    signal?: unknown,
    strictHint?: boolean,
  ) => Promise<string | null>;
  runInternalPrompt: (
    text: string,
    signal?: unknown,
    opts?: { strictHint?: boolean },
  ) => Promise<string | null>;
};

describe("效率档严格模式 · 内部任务精简提示", () => {
  let panel: ChatPanel;
  let p: Internals;
  let storageDir: string;

  beforeEach(async () => {
    captured.length = 0;
    setConfigOverrides({ checkpoints: false, efficiencyMode: "strict" });
    storageDir = fs.mkdtempSync(path.join(os.tmpdir(), "iflow-strict-internal-"));
    panel = new ChatPanel(makeContext(storageDir), { workspaceRoot: here, watchers: makeWatchers() });
    p = panel as unknown as Internals;
    p.resolveWorkspaceHandshakeCreds = async () => ({ baseUrl: "http://localhost:9/v1", apiKey: "x", modelName: "m" });
    p.store.sessionMeta({ currentModelId: "m" });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await panel.dispose();
    fs.rmSync(storageDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });

  it("strict 下纯文本任务前置一行精简提示，只有真实证据与如实报告", async () => {
    await p.runInternalPrompt("rewrite this", undefined, { strictHint: true });
    expect(captured[0]).toBe(`${EFFICIENCY_STRICT_INTERNAL_HINT}\n\nrewrite this`);
    expect(EFFICIENCY_STRICT_INTERNAL_HINT).toContain("real evidence");
    expect(EFFICIENCY_STRICT_INTERNAL_HINT).toContain("report failures");
    expect(EFFICIENCY_STRICT_INTERNAL_HINT.toLowerCase()).not.toContain("reproduce");
    expect(EFFICIENCY_STRICT_INTERNAL_HINT.toLowerCase()).not.toContain("artifact");
  });

  it("strict 下 JSON 契约任务不注入，raw JSON only 解析不被破坏", async () => {
    const jsonPrompt = 'Exactly one JSON object and NOTHING else. Output the raw JSON object directly.';
    const raw = await p.completeInternalPrompt(jsonPrompt, 1000, 1000);
    expect(captured[0]).toBe(jsonPrompt);
    expect(raw).toBe('{"ok":true}');
    expect(JSON.parse(raw!)).toEqual({ ok: true });
  });

  it("前置提示作为独立行，原始 JSON 输出约束仍是提示词最后一条", () => {
    const jsonPrompt = 'Exactly one JSON object and NOTHING else. Output the raw JSON object directly.';
    const decorated = withStrictInternalHint(jsonPrompt, true);
    expect(decorated.startsWith(EFFICIENCY_STRICT_INTERNAL_HINT + "\n\n")).toBe(true);
    expect(decorated.endsWith(jsonPrompt)).toBe(true);
    expect(withStrictInternalHint(jsonPrompt, false)).toBe(jsonPrompt);
  });

  it("steady 下纯文本任务不注入精简提示", async () => {
    setConfigOverrides({ checkpoints: false, efficiencyMode: "steady" });
    await p.runInternalPrompt("rewrite this", undefined, { strictHint: true });
    expect(captured[0]).toBe("rewrite this");
  });
});
