import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import path from "node:path";
import os from "node:os";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { rmTempDir } from "./rm-temp-dir.js";
import { setConfigOverrides } from "./vscode-stub.js";
import { ChatPanel, DisposedError } from "../src/panel/panel.js";
import { AcpClient } from "../src/acp/client.js";
import { acpSessionFilePath } from "../src/acp/models-query.js";
import type { PanelServices } from "../src/panel/panel.js";
import type { SessionState } from "../shared/messages.js";
import type * as vscode from "vscode";

const here = path.dirname(fileURLToPath(import.meta.url));
const mockAgent = path.join(here, "mock-acp-agent.mjs");

// Deterministic fast spawn prelude: without this, ensureClient() shells out to
// `where.exe node` + `node --version` and copies the node binary into a fresh
// temp runtime dir for EVERY test. Under CI coverage load that prelude can
// outlast the waitFor window, leaving `p.client` null when dispose() runs —
// the source of both the waitFor timeout and the afterEach hook timeout.
// Same convention as panel-spawn-env.test.ts / super-spawn-credentials.test.ts.
beforeEach(() => setConfigOverrides({ nodePath: process.execPath }));
afterEach(() => setConfigOverrides({}));

/**
 * Review A3: dispose() must cancel an in-flight connect handshake instead of
 * leaving the spawned node process alive until the child's own initialize
 * timeout (up to 120s). The mock agent's `hang_initialize` mode never answers
 * initialize, so the panel's own teardown is the only thing that can end the
 * handshake — the right order (kill first, then settle) makes that fast.
 */

function makeContext(storageDir: string): vscode.ExtensionContext {
  const store = new Map<string, unknown>();
  const state = {
    get: <T>(key: string, defaultValue?: T): T => (store.has(key) ? store.get(key) : defaultValue) as T,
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

/** Watcher doubles: the vscode stub has no watcher API, so the panel is handed these. */
function makeWatchers(): NonNullable<PanelServices["watchers"]> {
  const noop = () => ({ dispose: () => {} });
  return [
    { dispose: () => {}, onDidCreate: noop, onDidChange: noop, onDidDelete: noop },
    { dispose: () => {}, onDidCreate: noop, onDidChange: noop, onDidDelete: noop },
  ];
}

const panelOf = (panel: ChatPanel) =>
  panel as unknown as {
    connecting: Promise<void> | null;
    client: unknown;
    disposed: boolean;
    ensureClient: () => Promise<unknown>;
    restartCli: () => Promise<void>;
    store: { getState: () => { status: string; errorMessage: string | null; connectEpoch: number } };
  };

describe("ChatPanel delete-user-message transaction", () => {
  let panel: ChatPanel;
  let iflowHome: string;
  let storageDir: string;

  beforeEach(async () => {
    iflowHome = await mkdtemp(path.join(os.tmpdir(), "iflow-delete-test-"));
    process.env.IFLOW_HOME = iflowHome;
    // Per-test storage dir: transcript writes must never land in the shared
    // test/transcripts dir (parallel workers race there).
    storageDir = await mkdtemp(path.join(os.tmpdir(), "iflow-delete-storage-"));
    panel = new ChatPanel(makeContext(storageDir), { workspaceRoot: here, watchers: makeWatchers() });
  });

  afterEach(async () => {
    await panel.dispose();
    await rmTempDir(iflowHome);
    await rmTempDir(storageDir);
    delete process.env.IFLOW_HOME;
  });

  function harness(loadSession: () => Promise<void> | void) {
    const p = panel as unknown as {
      client: unknown;
      store: { getState: () => SessionState; userPrompt: (text: string) => void; sessionStarted: (meta: unknown) => void };
      deleteUserMessage: (id: string) => Promise<void>;
      sendPrompt: (text: string) => Promise<void>;
      historySyncBusy: boolean;
      ownTranscriptFilePath: (id: string) => string;
    };
    p.store.sessionStarted({ sessionId: "delete-session", currentModelId: "model-a", modes: { currentModeId: "default", availableModes: [] } });
    p.store.userPrompt("first");
    p.store.userPrompt("second");
    p.store.getState().status = "idle";
    p.client = {
      loadSession: vi.fn(async () => loadSession()),
      setMode: vi.fn(async () => ({ success: true })),
      setModel: vi.fn(async () => ({ success: true })),
    };
    return p;
  }

  async function seedCliHistory() {
    const file = acpSessionFilePath("delete-session");
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify({ chatHistory: [
      { role: "user", parts: [{ text: "first" }] },
      { role: "model", parts: [{ text: "reply" }] },
      { role: "user", parts: [{ text: "second" }] },
    ] }), "utf8");
    return file;
  }

  it("retains the original transcript when the CLI reload fails and releases the lock", async () => {
    const p = harness(async () => { throw new Error("reload failed"); });
    const file = await seedCliHistory();
    const targetId = p.store.getState().blocks[0]!.id!;
    await p.deleteUserMessage(targetId);
    expect(p.store.getState().blocks).toHaveLength(2);
    expect(p.historySyncBusy).toBe(false);
    expect(p.store.getState().initializing).toBe(false);
    expect(JSON.parse(await readFile(file, "utf8")).chatHistory).toHaveLength(3);
  });

  it("blocks a prompt while the CLI history reload is in flight", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const p = harness(() => gate);
    await seedCliHistory();
    const targetId = p.store.getState().blocks[0]!.id!;
    const deleting = p.deleteUserMessage(targetId);
    await vi.waitFor(() => expect(p.historySyncBusy).toBe(true));
    await p.sendPrompt("must not start");
    expect(p.store.getState().blocks).toHaveLength(2);
    release();
    await deleting;
  });

  it("persists an empty transcript after a successful deletion", async () => {
    const p = harness(() => undefined);
    await seedCliHistory();
    const targetId = p.store.getState().blocks[0]!.id!;
    await p.deleteUserMessage(targetId);
    expect(p.store.getState().blocks).toHaveLength(0);
    const persisted = JSON.parse(await readFile(p.ownTranscriptFilePath("delete-session"), "utf8"));
    expect(persisted.blocks).toEqual([]);
  });

  it("never persists an empty transcript on dispose (tombstone is delete-only)", async () => {
    // Regression (6d89c4f): the tombstone write must stay exclusive to the
    // delete path. A dispose flush of an EMPTY session would create a
    // transcript file, making the dead husk look restorable — prune keeps it,
    // restoreLastSession restores a broken empty shell.
    const p = harness(() => undefined);
    // Blocks were added then fully deleted WITHOUT the delete-message path
    // (simulates any other truncation) — dispose must not persist the husk.
    p.store.getState().blocks.length = 0;
    await panel.dispose();
    const file = p.ownTranscriptFilePath("delete-session");
    expect(existsSync(file)).toBe(false);
  });
});

describe("ChatPanel dispose vs in-flight connect (review A3)", () => {
  let panel: ChatPanel;
  let storageDir: string;

  beforeEach(async () => {
    // hang_initialize: the child never answers initialize, so the handshake
    // can only end via the panel's teardown.
    process.env.ACP_MOCK_MODE = "hang_initialize";
    storageDir = await mkdtemp(path.join(os.tmpdir(), "iflow-dispose-storage-"));
    const services: PanelServices = {
      entryOverride: mockAgent,
      workspaceRoot: here,
      watchers: makeWatchers(),
    };
    panel = new ChatPanel(makeContext(storageDir), services);
  });

  afterEach(async () => {
    // Belt-and-braces: a failed test must not leak the mock agent's node process.
    try {
      await panel.dispose();
    } catch {
      // already disposed
    }
    await rmTempDir(storageDir);
    delete process.env.ACP_MOCK_MODE;
  });

  it("kills the child and settles the handshake instead of hanging on initialize", async () => {
    const p = panelOf(panel);
    const connect = p.ensureClient();
    void connect.catch(() => {}); // keep the rejection handled while dispose() runs
    // Wait until the child is actually spawned (ensureClient is async).
    await vi.waitFor(() => expect(p.client).not.toBeNull(), { timeout: 12_000, interval: 50 });
    expect(p.connecting).not.toBeNull();

    const t0 = Date.now();
    await panel.dispose();
    // The kill must be prompt — NOT left to run until the child's 120s
    // initialize timeout. 5s is generous against that.
    expect(Date.now() - t0).toBeLessThan(5000);
    expect(p.connecting).toBeNull();
    expect(p.client).toBeNull();
    // The handshake rejected rather than resolving with a doomed client.
    await expect(connect).rejects.toThrow(DisposedError);
  }, 15000);

  it("refuses to start a new connect after dispose", async () => {
    const p = panelOf(panel);
    await panel.dispose();
    await expect(p.ensureClient()).rejects.toThrow(DisposedError);
    expect(p.client).toBeNull();
  });

  it("does not mark the store errored when the handshake bailed on dispose", async () => {
    const p = panelOf(panel);
    void p.ensureClient().catch(() => {});
    await vi.waitFor(() => expect(p.client).not.toBeNull(), { timeout: 12_000, interval: 50 });
    expect(p.connecting).not.toBeNull();
    await panel.dispose();
    // The store is destroyed, so the handshake must skip markError/setAuth.
    expect(p.store.getState().errorMessage).toBeNull();
  }, 15000);
});

/**
 * P0-3 (UI audit): the splash's 「重启 CLI」 and the error toast's 「重试」
 * both route to restartCli. Before the generation guard, a restart during a
 * wedged initialize was a silent no-op: this.client was still null-ish for
 * the OLD child path and ensureClient handed the same wedged `connecting`
 * promise straight back. The mock's hang_initialize mode reproduces the wedge;
 * clearing the env before the restart lets the replacement child answer.
 */
describe("ChatPanel restartCli vs wedged connect (P0-3)", () => {
  let panel: ChatPanel;
  let storageDir: string;

  beforeEach(async () => {
    storageDir = await mkdtemp(path.join(os.tmpdir(), "iflow-restart-storage-"));
  });

  afterEach(async () => {
    try {
      await panel.dispose();
    } catch {
      // already disposed
    }
    await rmTempDir(storageDir);
    delete process.env.ACP_MOCK_MODE;
  });

  it("supersedes a wedged initialize and boots a fresh CLI instead of hanging", async () => {
    process.env.ACP_MOCK_MODE = "hang_initialize";
    panel = new ChatPanel(makeContext(storageDir), {
      entryOverride: mockAgent,
      workspaceRoot: here,
      watchers: makeWatchers(),
    });
    const p = panelOf(panel);
    const wedged = p.ensureClient();
    void wedged.catch(() => {}); // the superseded handshake rejects — keep it handled
    await vi.waitFor(() => expect(p.client).not.toBeNull(), { timeout: 12_000, interval: 50 });

    // The replacement child must answer initialize: drop the hang mode BEFORE
    // restartCli spawns it (AcpClient snapshots process.env at spawn time).
    delete process.env.ACP_MOCK_MODE;
    const t0 = Date.now();
    await p.restartCli();
    // The wedged child's dispose rejects its pending initialize immediately
    // (no waiting for the 120s request timeout) and the fresh handshake rides
    // the mock's normal answers. Generous bound vs the 120s it replaces.
    expect(Date.now() - t0).toBeLessThan(20000);

    // Success state: connected, no error leaked from the superseded catch.
    await vi.waitFor(() => expect(p.store.getState().status).toBe("idle"), { timeout: 5000 });
    expect(p.store.getState().errorMessage).toBeNull();
    expect(p.connecting).toBeNull();
    expect(p.client).not.toBeNull();
    // The splash must see this boot as a NEW attempt (its elapsed timer
    // re-anchors on connectEpoch) — otherwise the restart looks like a no-op.
    expect(p.store.getState().connectEpoch ?? 0).toBeGreaterThanOrEqual(1);
    // The wedged handshake rejected (superseded), it never resolved.
    await expect(wedged).rejects.toThrow();
  }, 30000);
});

/**
 * S4 (3.5.0) / AGENTS.md pitfall #20 — a FAILED initialize handshake must
 * kill the spawned child at BOTH safety nets: AcpClient.connect()'s own
 * catch (point 1) and ChatPanel.ensureClient()'s catch (point 2). Patching
 * the prototype lets us observe both calls even though the panel creates
 * the client internally. No runtime behaviour changes — this only pins it.
 */
describe("ChatPanel connect failure disposes child at both points (S4)", () => {
  let panel: ChatPanel;
  let storageDir: string;

  beforeEach(async () => {
    storageDir = await mkdtemp(path.join(os.tmpdir(), "iflow-dispose-both-"));
  });

  afterEach(async () => {
    try {
      await panel.dispose();
    } catch {
      // already disposed
    }
    await rmTempDir(storageDir);
    delete process.env.ACP_MOCK_MODE;
  });

  it("calls dispose from both the client catch and the panel catch on initialize error", async () => {
    process.env.ACP_MOCK_MODE = "error_initialize";
    panel = new ChatPanel(makeContext(storageDir), {
      entryOverride: mockAgent,
      workspaceRoot: here,
      watchers: makeWatchers(),
    });
    const p = panelOf(panel);
    const disposeSpy = vi.spyOn(AcpClient.prototype, "dispose");
    try {
      let rejected = false;
      try {
        await p.ensureClient();
      } catch {
        rejected = true;
      }
      expect(rejected).toBe(true);
      // Point 1: AcpClient.connect() catch; point 2: ensureClient() catch.
      // The failed handshake nulls this.client before the rejection escapes,
      // so panel.dispose() adds no third call — >=2 proves both nets fired.
      expect(disposeSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
      expect(p.client).toBeNull();
    } finally {
      disposeSpy.mockRestore();
    }
  }, 15000);
});
