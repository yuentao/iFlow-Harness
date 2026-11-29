import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type * as vscodeTypes from "vscode";
import { ChatPanel } from "../src/panel/panel.js";
import type { PanelServices } from "../src/panel/panel.js";
import { setConfigOverrides } from "./vscode-stub.js";
import { findCommandPreexec, parseSlashCommandName } from "../shared/command-preexec.js";

const here = path.dirname(fileURLToPath(import.meta.url));

function makeContext(storageDir: string): vscodeTypes.ExtensionContext {
  const store = new Map<string, unknown>();
  const state = {
    get: <T>(key: string, defaultValue?: T): T => (store.has(key) ? (store.get(key) as T) : (defaultValue as T)),
    update: () => Promise.resolve(),
    keys: () => [...store.keys()],
    delete: () => Promise.resolve(),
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
  } as unknown as vscodeTypes.ExtensionContext;
}

function makeWatchers(): NonNullable<PanelServices["watchers"]> {
  const noop = () => ({ dispose: () => {} });
  return [
    { dispose: () => {}, onDidCreate: noop, onDidChange: noop, onDidDelete: noop },
    { dispose: () => {}, onDidCreate: noop, onDidChange: noop, onDidDelete: noop },
  ];
}

type PromptBlock = { type: string; text?: string };

type PanelInternals = {
  client: unknown;
  panelVisible: boolean;
  sessionCwd: string | null;
  ensureClient: () => Promise<unknown>;
  persistActiveTranscript: () => Promise<void>;
  touchActiveTranscript: () => Promise<void>;
  touchActiveSession: () => Promise<void>;
  runTurnFollowup: (sessionId: string, opts: unknown) => Promise<void>;
  maybeAutoCompressOnIdle: (sessionId: string) => Promise<boolean>;
  ensureSuperAgentForDispatch: () => Promise<unknown>;
  promptWithRetry: (client: unknown, sessionId: string, prompt: PromptBlock[]) => Promise<{ stopReason: string }>;
  handleWebviewMessage: (msg: { type: string; [k: string]: unknown }) => Promise<void>;
  pendingDelegatedUserTurns: unknown[];
  store: {
    getState: () => { status: string; sessionId: string | null; compressing: boolean };
    sessionStarted: (meta: { sessionId: string }) => void;
    userPrompt: (text: string) => number;
    promptCompleted: (stopReason: string, usage?: unknown) => void;
    sendToast: (...args: unknown[]) => number;
    dismissToast: (id: number) => void;
  };
};

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

async function waitFor(predicate: () => boolean, timeoutMs = 2000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!predicate() && Date.now() < deadline) await flush();
}

/**
 * `!{cmd}` 自定义命令的坏体验：CLI 在命令展开时执行它，门控读 excludeTools；
 * 主会话的 disallowed_tools 含 run_shell_command，ACP 又不支持审批，最终用户
 * 只会看到底层 `Shell tool is globally disabled` 报错、回合直接结束。
 *
 * 宿主必须在派发前识别命令模板里的 `!{`，给出可操作提示并拒绝这一轮；
 * 解析不到命令文件（或模板不含 `!{`）时必须保持原有行为，绝不误拦。
 */
describe("自定义命令 !{cmd} 派发前闸门", () => {
  let panel: ChatPanel;
  let p: PanelInternals;
  let workDir: string;
  let storageDir: string;
  let calls: PromptBlock[][];
  let toasts: { level: string; message: string }[];
  let spawn: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    setConfigOverrides({
      checkpoints: false,
      autoTitle: false,
      autoMemoryCapture: false,
      nextStepSuggestions: false,
    });
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), "iflow-cmd-preexec-"));
    storageDir = fs.mkdtempSync(path.join(os.tmpdir(), "iflow-cmd-preexec-store-"));
    fs.mkdirSync(path.join(workDir, ".iflow", "commands"), { recursive: true });
    panel = new ChatPanel(makeContext(storageDir), { workspaceRoot: workDir, watchers: makeWatchers() });
    p = panel as unknown as PanelInternals;
    p.sessionCwd = workDir;
    calls = [];
    toasts = [];
    spawn = vi.fn();
    const fakeClient = { dispose: () => {} };
    p.client = fakeClient;
    p.ensureClient = async () => fakeClient;
    p.ensureSuperAgentForDispatch = (async () => ({ spawn })) as unknown as PanelInternals["ensureSuperAgentForDispatch"];
    p.persistActiveTranscript = async () => {};
    p.touchActiveSession = async () => {};
    p.runTurnFollowup = async () => {};
    p.maybeAutoCompressOnIdle = async () => false;
    p.promptWithRetry = vi.fn(async (_c: unknown, _s: string, prompt: PromptBlock[]) => {
      calls.push(prompt);
      return { stopReason: "end_turn" };
    }) as unknown as PanelInternals["promptWithRetry"];
    vi.spyOn(p.store, "sendToast").mockImplementation(((level: string, message: string) => {
      toasts.push({ level, message });
      return 0;
    }) as unknown as PanelInternals["store"]["sendToast"]);
    p.store.sessionStarted({ sessionId: "preexec-session" });
    p.store.getState().status = "idle";
    p.panelVisible = true;
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await panel.dispose();
    fs.rmSync(workDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    fs.rmSync(storageDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });

  const writeCommand = (name: string, content: string, ext = ".md"): void => {
    fs.writeFileSync(path.join(workDir, ".iflow", "commands", `${name}${ext}`), content, "utf8");
  };

  it("① 含 !{echo RAN} 的 .md：识别、明确提示、不派发、不暴露底层报错", async () => {
    writeCommand("iflow-test-preexec", "# test\n\n!{echo RAN}\n");

    await p.handleWebviewMessage({ type: "sendPrompt", text: "/iflow-test-preexec arg" });
    await flush();

    expect(calls).toHaveLength(0);
    expect(spawn).not.toHaveBeenCalled();
    expect(p.pendingDelegatedUserTurns).toHaveLength(0);
    expect(toasts).toHaveLength(1);
    expect(toasts[0]!.level).toBe("warning");
    expect(toasts[0]!.message).toContain("!{cmd}");
    expect(toasts[0]!.message).toContain("子会话");
    expect(toasts[0]!.message).toContain("iflow-test-preexec");
    // 底层错误绝不能被当成这一轮的结果呈现给用户
    expect(toasts[0]!.message).not.toContain("Shell tool is globally disabled");
    expect(toasts[0]!.message).not.toContain("Error executing slash command");
  });

  it("② 不含 !{ 的命令：行为不变，命令仍进入 prompt", async () => {
    writeCommand("iflow-test-plain", "# test\n\njust a prompt template\n");

    await p.handleWebviewMessage({ type: "sendPrompt", text: "/iflow-test-plain arg" });
    await waitFor(() => calls.length === 1);

    expect(calls).toHaveLength(1);
    expect(calls[0]![0]?.text).toContain("iflow-test-plain");
    expect(toasts).toHaveLength(0);
  });

  it("③ 解析不到命令文件：不误拦，照常派发", async () => {
    await p.handleWebviewMessage({ type: "sendPrompt", text: "/iflow-test-missing arg" });
    await waitFor(() => calls.length === 1);

    expect(calls).toHaveLength(1);
    expect(toasts).toHaveLength(0);
    expect(spawn).not.toHaveBeenCalled();
  });

  it("④ .toml 命令模板里的 !{ 同样被识别", async () => {
    writeCommand("iflow-test-toml", 'description = "test"\nprompt = "!{echo RAN}"\n', ".toml");

    await p.handleWebviewMessage({ type: "sendPrompt", text: "/iflow-test-toml" });
    await flush();

    expect(calls).toHaveLength(0);
    expect(toasts).toHaveLength(1);
    expect(toasts[0]!.message).toContain("!{cmd}");
  });

  it("⑤ 拒绝后车道已释放：下一条普通消息仍可正常发送", async () => {
    writeCommand("iflow-test-preexec", "# test\n\n!{echo RAN}\n");

    await p.handleWebviewMessage({ type: "sendPrompt", text: "/iflow-test-preexec" });
    await flush();
    await p.handleWebviewMessage({ type: "sendPrompt", text: "hello after refusal" });
    await waitFor(() => calls.length === 1);

    expect(calls).toHaveLength(1);
    expect(toasts).toHaveLength(1);
  });
});

describe("command-preexec 纯函数（临时命令目录）", () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "iflow-preexec-pure-"));
    fs.mkdirSync(path.join(dir, "commands"), { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });

  const readFile = async (file: string): Promise<string | null> => {
    try {
      return await fs.promises.readFile(file, "utf8");
    } catch {
      return null;
    }
  };

  it("解析命令名，拒绝路径穿越", () => {
    expect(parseSlashCommandName("/foo bar")).toBe("foo");
    expect(parseSlashCommandName("  /nested:child arg  ")).toBe("nested:child");
    expect(parseSlashCommandName("plain text")).toBeNull();
    expect(parseSlashCommandName("/../evil")).toBeNull();
  });

  it("只识别真实存在的命令文件；嵌套名按 : 映射目录", async () => {
    fs.mkdirSync(path.join(dir, "commands", "nested"), { recursive: true });
    fs.writeFileSync(path.join(dir, "commands", "nested", "child.md"), "!{echo RAN}", "utf8");
    const roots = [{ scope: "global" as const, dir: path.join(dir, "commands") }];

    const hit = await findCommandPreexec({
      text: "/nested:child",
      roots,
      readFile,
    });
    expect(hit.name).toBe("nested:child");
    expect(hit.hasPreexec).toBe(true);
    expect(hit.file).toBe(path.join(dir, "commands", "nested", "child.md"));

    const miss = await findCommandPreexec({ text: "/not-here", roots, readFile });
    expect(miss.hasPreexec).toBe(false);
    expect(miss.file).toBeNull();
  });

  it("同名命令 project 覆盖 global：project 不含 !{ 时不误拦", async () => {
    const globalDir = path.join(dir, "global", "commands");
    const projectDir = path.join(dir, "project", ".iflow", "commands");
    fs.mkdirSync(globalDir, { recursive: true });
    fs.mkdirSync(projectDir, { recursive: true });
    fs.writeFileSync(path.join(globalDir, "same.md"), "!{echo RAN}", "utf8");
    fs.writeFileSync(path.join(projectDir, "same.md"), "plain prompt", "utf8");
    // winner-first：project 在前，与 CLI Map.set 后写覆盖一致
    const roots = [
      { scope: "project" as const, dir: projectDir },
      { scope: "global" as const, dir: globalDir },
    ];

    const result = await findCommandPreexec({ text: "/same", roots, readFile });
    expect(result.file).toBe(path.join(projectDir, "same.md"));
    expect(result.hasPreexec).toBe(false);
  });

  it("未闭合的 `!{` 不会被 CLI 执行，不误拦", async () => {
    fs.writeFileSync(path.join(dir, "commands", "unclosed.md"), "literal !{ token", "utf8");
    const roots = [{ scope: "global" as const, dir: path.join(dir, "commands") }];

    const result = await findCommandPreexec({ text: "/unclosed", roots, readFile });
    expect(result.hasPreexec).toBe(false);
  });
});
