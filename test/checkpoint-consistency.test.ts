/**
 * Checkpoint index / transcript durability regression.
 *
 * - Conversation-anchor index writes share one serial chain; a failed write
 *   must not change the live projection, must clean its unique temp file,
 *   and must never leave an unhandled rejection in fire-and-forget callers.
 * - Max-turn retention prunes anchors, persists the rewritten index FIRST,
 *   then updates the projection. No shadow git repo / gc is involved.
 * - Two writers targeting the same index never collide on a fixed temp path.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  CheckpointService,
  type CheckpointServiceDeps,
} from "../src/panel/checkpoint-service.js";
import {
  SessionPersistenceService,
  TranscriptWriteFailureTracker,
  type SessionPersistenceDeps,
} from "../src/panel/session-persistence.js";
import { parseCheckpointIndex } from "../shared/checkpoints.js";
import { initialSessionState, type CheckpointUi, type SessionState } from "../shared/messages.js";

function cp(userBlockId: string, turnIndex: number): CheckpointUi {
  return {
    userBlockId,
    turnIndex,
    sha: null,
    createdAt: 1_000 + turnIndex,
    partial: true,
    label: `turn ${turnIndex}`,
  };
}

describe("checkpoint / transcript 落盘一致性", () => {
  let storageDir: string;
  let state: SessionState;
  let warns: string[];

  beforeEach(async () => {
    storageDir = await mkdtemp(path.join(os.tmpdir(), "iflow-cp-consistency-"));
    state = initialSessionState();
    state.sessionId = "s1";
    state.activeSessionId = "s1";
    warns = [];
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await rm(storageDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });

  function service(settings: Record<string, unknown> = {}): CheckpointService {
    const deps: CheckpointServiceDeps = {
      log: { info: () => {}, warn: (message) => warns.push(message) },
      getState: () => state,
      setCheckpoints: (next) => {
        state.checkpoints = next;
      },
      appendNotice: () => {},
      isDisposed: () => false,
      isHistorySyncBusy: () => false,
      getStorageDir: () => storageDir,
      deleteUserMessage: async () => {},
      readUserSetting: <T>(key: string, fallback: T): T =>
        (key in settings ? settings[key] : fallback) as T,
    };
    return new CheckpointService(deps);
  }

  function indexPath(): string {
    return path.join(storageDir, "checkpoints", "s1", "index.json");
  }

  function persistence(): SessionPersistenceService {
    const deps: SessionPersistenceDeps = {
      log: { info: () => {}, warn: () => {} },
      getStorageDir: () => storageDir,
      getSessionCwd: () => storageDir,
      getWorkspaceState: () => ({ get: () => [], update: async () => {} }) as unknown as import("vscode").Memento,
      defaultSessionLabel: "（无标题会话）",
      sessionsKey: "iflow.recentSessions",
      activeSessionKey: "iflow.activeSessionId",
      maxRecentSessions: 20,
      transcriptWriteFailures: new TranscriptWriteFailureTracker(() => {}),
    };
    return new SessionPersistenceService(deps);
  }

  it("索引写失败时投影不变、唯一临时文件被清理，并拒绝返回的 promise", async () => {
    state.checkpoints = [cp("u0", 0), cp("u1", 1)];
    const svc = service({ checkpointMaxTurns: 1 });
    // 目标路径被目录占用 → rename 必定失败。
    await mkdir(indexPath(), { recursive: true });

    await expect(svc.enforceCheckpointRetention("s1")).rejects.toThrow();

    expect(state.checkpoints.map((c) => c.userBlockId)).toEqual(["u0", "u1"]);
    const leftovers = (await readdir(path.dirname(indexPath()))).filter((name) => name.endsWith(".tmp"));
    expect(leftovers).toEqual([]);
  });

  it("轮数裁剪先落盘再更新投影，只保留最新锚点", async () => {
    state.checkpoints = [cp("u0", 0), cp("u1", 1), cp("u2", 2)];
    const svc = service({ checkpointMaxTurns: 1 });

    await svc.enforceCheckpointRetention("s1");

    expect(parseCheckpointIndex(await readFile(indexPath(), "utf8"))?.map((c) => c.userBlockId)).toEqual(["u2"]);
    expect(state.checkpoints.map((c) => c.userBlockId)).toEqual(["u2"]);
  });

  it("索引写与裁剪共用同一串行链：并发 persist 排在 retention 之后", async () => {
    state.checkpoints = [cp("u0", 0), cp("u1", 1)];
    const svc = service({ checkpointMaxTurns: 1 });

    const retention = svc.enforceCheckpointRetention("s1");
    const sentinel = cp("sentinel", 9);
    const persist = svc.persistCheckpointIndex("s1", [sentinel]);
    await Promise.all([retention, persist]);

    expect(parseCheckpointIndex(await readFile(indexPath(), "utf8"))?.map((c) => c.userBlockId)).toEqual([
      "sentinel",
    ]);
  });

  it("fire-and-forget 的索引写失败不产生 unhandled rejection", async () => {
    await mkdir(indexPath(), { recursive: true }); // rename 目标被占用 → 写失败
    const unhandled: unknown[] = [];
    const listener = (reason: unknown): void => {
      unhandled.push(reason);
    };
    process.on("unhandledRejection", listener);
    try {
      const svc = service({ checkpointMaxTurns: 0 });
      state.checkpoints = [cp("u0", 0)];
      svc.recordCheckpoint("s1", cp("u0", 0));
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(unhandled).toEqual([]);
      expect(warns.some((w) => w.includes("index persist failed"))).toBe(true);
    } finally {
      process.off("unhandledRejection", listener);
    }
  });

  it("并发 transcript 写使用唯一临时名：占用固定 .tmp 路径也不影响写入", async () => {
    const dir = path.join(storageDir, "transcripts");
    const target = path.join(dir, "shared.json");
    await mkdir(`${target}.tmp`, { recursive: true });
    const a = persistence();
    const b = persistence();
    const payloadA = a.serializeTranscript("A", []);
    const payloadB = b.serializeTranscript("B", []);

    await Promise.all([
      a.writeTranscriptFile("shared", payloadA),
      b.writeTranscriptFile("shared", payloadB),
    ]);

    const raw = await readFile(target, "utf8");
    expect([payloadA, payloadB]).toContain(raw);
    expect(existsSync(target)).toBe(true);
  });

  it("索引写失败时唯一临时文件被清理，且返回的 promise 拒绝可被观察", async () => {
    await mkdir(indexPath(), { recursive: true });
    const svc = service({ checkpointMaxTurns: 0 });

    await expect(svc.persistCheckpointIndex("s1", [cp("u0", 0)])).rejects.toThrow();
    const leftovers = (await readdir(path.dirname(indexPath()))).filter((name) => name.endsWith(".tmp"));
    expect(leftovers).toEqual([]);
  });
});