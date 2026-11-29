/**
 * H4 数据丢失链回归：transcript 写盘失败被静默吞掉 → hasPersistedTranscript
 * 纯存在性判断 → 误判不可恢复 → prune GC → 无条件弹「已恢复会话」。
 *
 * 覆盖三层：① 写入失败时 promise 可观测（mock fs 抛错）；② 恢复 seed 写失败
 * 后不弹成功、不 forget；③ 失败/刚恢复会话不被 prune 回收，且记录有上限/TTL。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import * as vscode from "vscode";
import {
  SessionPersistenceService,
  TranscriptWriteFailureTracker,
  TRANSCRIPT_WRITE_FAILURE_CAP,
  TRANSCRIPT_WRITE_FAILURE_TTL_MS,
  type SessionPersistenceDeps,
} from "../src/panel/session-persistence.js";
import {
  SessionRestoreService,
  type SessionRestoreDeps,
} from "../src/panel/session-restore.js";
import { initialSessionState, type SessionState } from "../shared/messages.js";

/** Armed only by the failure cases; otherwise the real writeFile runs. */
const fsState = vi.hoisted(() => ({ failWrite: false }));
vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...actual,
    writeFile: async (...args: unknown[]) => {
      if (fsState.failWrite) throw new Error("disk full (ENOSPC)");
      return await (actual.writeFile as unknown as (...a: unknown[]) => Promise<void>)(...args);
    },
  };
});

// Keep prune's super-agent seams empty so only the session filter is exercised.
vi.mock("../src/panel/super-store.js", () => ({
  listSuperSessionArchiveFiles: vi.fn(async () => []),
  listSuperTranscriptFiles: vi.fn(async () => []),
  readSuperSessionArchive: vi.fn(async () => ({ sessions: [] })),
  superSessionFileName: (id: string) => `${id}.json`,
  superSessionsDir: (dir: string) => dir,
  superTranscriptFileName: (id: string) => `${id}-transcript.json`,
}));

describe("H4 - transcript 写失败可观测", () => {
  let storageDir: string;

  function deps(sink: (id: string, error: unknown) => void): SessionPersistenceDeps {
    return {
      log: { info: () => {}, warn: () => {} },
      getStorageDir: () => storageDir,
      getSessionCwd: () => null,
      getWorkspaceState: () =>
        ({ get: () => [], update: async () => {} }) as unknown as import("vscode").Memento,
      defaultSessionLabel: "（无标题会话）",
      sessionsKey: "iflow.recentSessions",
      activeSessionKey: "iflow.activeSessionId",
      maxRecentSessions: 20,
      transcriptWriteFailures: new TranscriptWriteFailureTracker(sink),
    };
  }

  beforeEach(async () => {
    fsState.failWrite = false;
    storageDir = await mkdtemp(path.join(os.tmpdir(), "iflow-h4-write-"));
  });

  afterEach(async () => {
    fsState.failWrite = false;
    vi.restoreAllMocks();
    await rm(storageDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });

  it("写失败时返回的 promise 与 awaitPersistChain 都抛出真实错误，并按 sessionId 去重上报", async () => {
    const reports: Array<{ id: string; error: unknown }> = [];
    const svc = new SessionPersistenceService(deps((id, error) => reports.push({ id, error })));
    fsState.failWrite = true;

    const first = svc.enqueueTranscriptWrite("s1", () => svc.serializeTranscript("t", []));
    await expect(first).rejects.toThrow("disk full (ENOSPC)");
    // awaitPersistChain 不再吞错：上游据此停止「文件不存在 = 空会话」的误判。
    await expect(svc.awaitPersistChain()).rejects.toThrow("disk full (ENOSPC)");
    expect(svc.hadWriteFailure("s1")).toBe(true);
    expect(svc.hasPersistedTranscript("s1")).toBe(false);
    expect(reports).toHaveLength(1);
    expect(reports[0]?.id).toBe("s1");
    expect((reports[0]?.error as Error).message).toContain("disk full");

    // 同一会话的后续失败不再产生新 toast（去重/节流），但 promise 仍可观测。
    const second = svc.enqueueTranscriptWrite("s1", () => svc.serializeTranscript("t", []));
    await expect(second).rejects.toThrow("disk full (ENOSPC)");
    await expect(svc.awaitPersistChain()).rejects.toThrow("disk full (ENOSPC)");
    expect(reports).toHaveLength(1);
  });

  it("写成功后清除失败记录，下一次失败重新上报", async () => {
    const report = vi.fn();
    const svc = new SessionPersistenceService(deps(report));
    fsState.failWrite = true;
    await expect(
      svc.enqueueTranscriptWrite("s2", () => svc.serializeTranscript("t", [])),
    ).rejects.toThrow("disk full");
    expect(report).toHaveBeenCalledTimes(1);

    fsState.failWrite = false;
    await expect(
      svc.enqueueTranscriptWrite("s2", () => svc.serializeTranscript("t", [])),
    ).resolves.toBeUndefined();
    expect(svc.hadWriteFailure("s2")).toBe(false);

    fsState.failWrite = true;
    await expect(
      svc.enqueueTranscriptWrite("s2", () => svc.serializeTranscript("t", [])),
    ).rejects.toThrow("disk full");
    expect(report).toHaveBeenCalledTimes(2);
  });

  it("失败记录有上限与 TTL，不会无界增长", () => {
    const now = vi.spyOn(Date, "now");
    try {
      now.mockReturnValue(1_000_000);
      const had = vi.fn();
      const tracker = new TranscriptWriteFailureTracker(had);
      const total = TRANSCRIPT_WRITE_FAILURE_CAP + 10;
      for (let i = 0; i < total; i++) tracker.recordFailure(`s${i}`, new Error("x"));
      // 每个不同 id 首报一次；最早的记录被上限逐出。
      expect(had).toHaveBeenCalledTimes(total);
      expect(tracker.hadFailure("s0")).toBe(false);
      expect(tracker.hadFailure(`s${total - 1}`)).toBe(true);

      // TTL 到期后全部失效。
      now.mockReturnValue(1_000_000 + TRANSCRIPT_WRITE_FAILURE_TTL_MS + 1);
      expect(tracker.hadFailure(`s${total - 1}`)).toBe(false);
    } finally {
      now.mockRestore();
    }
  });
});

/** Minimal deps for the restore/prune service; tests override just the seams. */
function restoreDeps(overrides: Record<string, unknown> = {}): SessionRestoreDeps {
  let state = initialSessionState();
  state.sessionId = "old-active";
  state.activeSessionId = "old-active";
  let outcome = "completed";
  const base: Record<string, unknown> = {
    log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    isHistorySyncBusy: () => false,
    isDroppingForReset: () => false,
    isDisposed: () => false,
    getSessionCwd: () => "/virtual",
    setSessionCwd: () => {},
    getWorkspaceRoot: () => "/virtual",
    getExtensionPath: () => "/virtual/ext",
    isRestoring: () => false,
    setRestoring: () => {},
    getRestoringSessionId: () => null,
    setRestoringSessionId: () => {},
    getReplayTitle: () => null,
    setReplayTitle: () => {},
    isRestoreAbort: () => false,
    setRestoreAbort: () => {},
    isPendingNewSession: () => false,
    setPendingNewSession: () => {},
    getLastRestoreOutcome: () => outcome,
    setLastRestoreOutcome: (v: string) => {
      outcome = v;
    },
    getRestoreSettle: () => null,
    setRestoreSettle: () => {},
    getAbandonedRestoreIds: () => new Set<string>(),
    getContextReportBaseline: () => 0,
    setContextReportBaseline: () => {},
    getPendingSwitchModel: () => null,
    setPendingSwitchModel: () => {},
    getWorkspaceActiveSessionId: () => null,
    getState: () => state,
    replaceState: (next: SessionState) => {
      state = next;
    },
    setInitializing: () => {},
    replaceTranscript: () => {},
    sessionStarted: () => {},
    markError: vi.fn(),
    sendToast: vi.fn(),
    setSessions: () => {},
    persistence: {
      ownTranscriptFileName: (id: string) => `${id}.json`,
      transcriptDir: () => "/virtual/transcripts",
    } as unknown,
    migrateLegacyTranscripts: async () => {},
    readPersistedSessions: () => [],
    persistSessions: vi.fn(async () => {}),
    listOwnTranscriptFileNames: async () => [],
    loadCheckpointIndex: async () => {},
    finalizeCheckpointIndex: () => {},
    checkpointRoot: () => "/virtual/no-such-checkpoints",
    clearQqTakeover: () => {},
    clearQqRemoteDetachedSessions: () => {},
    hasPersistedTranscript: () => true,
    forgetSession: vi.fn(async () => {}),
    ensureClient: async () => {
      throw new Error("no client");
    },
    queryLiveModels: async () => [],
    publishSuperSessions: () => {},
    resetSuperDirectiveScans: () => {},
    getMainSessionSettings: () => ({}),
    sessionAddDirsFor: () => null,
    publishWorkspaceRoots: () => {},
    loadPersistedTranscript: async () => ({
      blocks: [{ kind: "user", id: "u1", text: "旧消息" }] as SessionState["blocks"],
      firstUserText: "旧消息",
    }),
    workspaceModelId: () => null,
    applyLiveModels: () => {},
    validateModelForPush: async () => null,
    setModel: async () => {},
    applyThinkLevel: async () => {},
    cleanupEmptySession: async () => {},
    recordSession: async () => {},
    persistActiveTranscript: async () => {},
    hadTranscriptWriteFailure: () => false,
    getRecentlyRestoredIds: () => new Map<string, number>(),
    restoreSuperSessions: async () => {},
    postSound: () => {},
    superStoreDir: () => "/virtual/super",
  };
  return { ...base, ...overrides } as unknown as SessionRestoreDeps;
}

describe("H4 - 恢复 seed 写失败", () => {
  afterEach(() => vi.restoreAllMocks());

  it("失败后不弹「已恢复会话」、不 forget，并弹出含真实错误的 toast", async () => {
    const infos: string[] = [];
    vi.spyOn(vscode.window, "showInformationMessage").mockImplementation((async (m: string) => {
      infos.push(m);
      return undefined;
    }) as never);
    const client = {
      getInitializeResult: () => ({ agentCapabilities: { loadSession: true } }),
      newSession: vi.fn(async () => ({
        sessionId: "probe-1",
        modes: { currentModeId: "default", availableModes: [{ id: "default" }] },
        _meta: { models: { currentModelId: "m1" }, availableCommands: [], availableSkills: [] },
      })),
      loadSession: vi.fn(async () => ({ sessionId: "s1" })),
    };
    const deps = restoreDeps({
      ensureClient: async () => client,
      // seed 写失败：必须让 restoreSession 走失败分支。
      persistActiveTranscript: async () => {
        throw new Error("disk full (ENOSPC)");
      },
    });

    const ok = await new SessionRestoreService(deps).restoreSession("s1");

    expect(ok).toBe(false);
    expect(infos.some((m) => m.includes("已恢复会话"))).toBe(false);
    expect(deps.forgetSession).not.toHaveBeenCalled();
    expect(deps.markError).toHaveBeenCalledWith(expect.stringContaining("disk full (ENOSPC)"));
    expect(deps.sendToast).toHaveBeenCalledWith(
      "error",
      expect.stringContaining("disk full (ENOSPC)"),
    );
    expect(deps.getLastRestoreOutcome()).toBe("failed");
  });
});

describe("H4 - prune 保护", () => {
  afterEach(() => vi.restoreAllMocks());

  it("写失败过或刚恢复的会话不被回收", async () => {
    const sessions = [
      { id: "failed", label: "写失败", updatedAt: 3 },
      { id: "fresh", label: "刚恢复", updatedAt: 2 },
      { id: "dead", label: "死壳", updatedAt: 1 },
    ];
    const deps = restoreDeps({
      readPersistedSessions: () => sessions,
      hasPersistedTranscript: () => false,
      hadTranscriptWriteFailure: (id: string) => id === "failed",
      getRecentlyRestoredIds: () => new Map([["fresh", Date.now()]]),
      getState: () => ({ activeSessionId: "some-other-live" }),
    });

    const kept = await new SessionRestoreService(deps).pruneUnrestorableSessions();

    expect(kept.map((s) => s.id)).toEqual(["failed", "fresh"]);
    expect(deps.persistSessions).toHaveBeenCalledWith([expect.objectContaining({ id: "failed" }), expect.objectContaining({ id: "fresh" })], "failed");
  });
});
