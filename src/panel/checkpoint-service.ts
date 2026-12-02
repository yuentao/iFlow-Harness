/**
 * CheckpointService — turn-level conversation checkpoints, extracted from
 * `panel.ts` (阶段 4 of the panel split).
 *
 * A checkpoint is only an anchor for a user turn (block id + ordinal + label
 * + time): there is no file snapshot and no shadow git repo. The index is a
 * JSON file under `storageUri/checkpoints/<sessionId>/index.json`, written
 * with the same atomic temp + rename discipline as transcripts. Rolling back
 * reuses the panel's `deleteUserMessage` chain (transcript + CLI history).
 *
 * Dependency rule: this module NEVER imports `panel.ts`. It only receives the
 * narrow callback surface below, so it cannot create an import cycle and can
 * be unit-tested without constructing a ChatPanel. All panel state that is
 * shared with other flows (`disposed`, `historySyncBusy`, the store,
 * `deleteUserMessage`) is read at CALL TIME through callbacks — never captured
 * as a context snapshot (AGENTS.md pitfall #8: sessionCwd, not process.cwd()).
 * Arrow wrappers in the panel preserve `this` binding.
 */

import path from "node:path";
import { readFile, writeFile, mkdir, rm, rename } from "node:fs/promises";
import * as vscode from "vscode";
import {
  checkpointSessionDirName,
  parseCheckpointIndex,
  planCheckpointRetention,
  pruneCheckpointsForBlocks,
  reanchorCheckpoints,
  serializeCheckpointIndex,
  upsertCheckpoint,
} from "../../shared/checkpoints.js";
import type { CheckpointUi, SessionState } from "../../shared/messages.js";
import { errorMessage } from "../acp/jsonrpc.js";

export interface CheckpointServiceDeps {
  /** Structured log sink (host output channel). */
  log: { info: (message: string) => void; warn: (message: string) => void };
  /** Store surface used by checkpoints (all read at call time). */
  getState(): SessionState;
  setCheckpoints(checkpoints: SessionState["checkpoints"]): void;
  appendNotice(text: string): void;
  /** Panel lifecycle flags shared with the new-session / cancel flows. */
  isDisposed(): boolean;
  isHistorySyncBusy(): boolean;
  /** Storage base (read at call time, never a context snapshot). */
  getStorageDir(): string;
  /** Conversation rollback reuses the panel's full delete-user-message chain. */
  deleteUserMessage(userBlockId: string, reason: "deleteMessage" | "rollback"): Promise<void>;
  /** `iflow.*` read with the panel's pending-write stash on top (see
   * ChatPanel.readUserSetting); absent in tests that drive the service alone. */
  readUserSetting?: <T>(key: string, fallback: T) => T;
}

/** Per-process sequence for unique temp file names (pid + seq, same
 * discipline as super-store.ts): multiple windows writing the same index
 * must never share a `${target}.tmp` path. */
let tmpSeq = 0;

export class CheckpointService {
  /** Persist chain for checkpoint index files (same discipline as transcripts). */
  private checkpointPersistChain: Promise<void> = Promise.resolve();
  /** Index loaded before a restore's id re-mint; consumed by finalizeCheckpointIndex. */
  private pendingCheckpointIndex: { sessionId: string; checkpoints: CheckpointUi[] } | null = null;

  constructor(private readonly deps: CheckpointServiceDeps) {}

  /** One `iflow.*` setting with the panel's pending-write stash on top. */
  private setting<T>(key: string, fallback: T): T {
    return this.deps.readUserSetting
      ? this.deps.readUserSetting<T>(key, fallback)
      : vscode.workspace.getConfiguration("iflow").get<T>(key, fallback);
  }

  checkpointRoot(): string {
    return path.join(this.deps.getStorageDir(), "checkpoints");
  }

  checkpointIndexPath(sessionId: string): string {
    return path.join(this.checkpointRoot(), checkpointSessionDirName(sessionId), "index.json");
  }

  private checkpointSettingEnabled(): boolean {
    return this.setting<boolean>("checkpoints", true);
  }

  /** Record one turn's conversation anchor into the store projection + index. */
  recordCheckpoint(sessionId: string, entry: CheckpointUi): void {
    if (this.deps.isDisposed() || !this.checkpointSettingEnabled()) return;
    const state = this.deps.getState();
    // Session switched (or the panel moved on) while the turn was prepared.
    if ((state.activeSessionId ?? state.sessionId) !== sessionId) return;
    // New entries never carry a file snapshot; sha/partial stay for old-index
    // compatibility only.
    const normalized: CheckpointUi = { ...entry, sha: null, partial: true };
    const next = upsertCheckpoint(state.checkpoints ?? [], normalized);
    this.deps.setCheckpoints(next);
    void this.persistCheckpointIndex(sessionId, next).catch((error: unknown) => {
      this.deps.log.warn(`checkpoint index persist failed for ${sessionId}: ${errorMessage(error)}`);
    });
    void this.enforceCheckpointRetention(sessionId).catch((error: unknown) => {
      this.deps.log.warn(`checkpoint retention failed for ${sessionId}: ${errorMessage(error)}`);
    });
  }

  /**
   * Post-record retention (setting: checkpointMaxTurns, 0 = off). Keeps the
   * newest N conversation anchors and rewrites the index; runs fire-and-forget
   * after a turn's checkpoint is recorded — never blocks the prompt, failures
   * only log (the next turn retries). The whole rewrite → index write runs on
   * the SAME chain as every other index write so a concurrent persist cannot
   * be overwritten by a stale retention snapshot.
   */
  async enforceCheckpointRetention(sessionId: string): Promise<void> {
    if (this.deps.isDisposed()) return;
    const maxTurns = this.setting<number>("checkpointMaxTurns", 0);
    if (maxTurns <= 0) return;
    const state = this.deps.getState();
    const activeId = state.activeSessionId ?? state.sessionId;
    if (activeId !== sessionId) return;
    const { kept, dropped } = planCheckpointRetention(state.checkpoints ?? [], maxTurns);
    if (dropped.length === 0) return;
    await this.enqueueCheckpointTask(async () => {
      if (this.deps.isDisposed()) return;
      const live = this.deps.getState();
      if ((live.activeSessionId ?? live.sessionId) !== sessionId) return;
      await this.writeCheckpointIndexFile(sessionId, kept);
      this.deps.setCheckpoints(kept);
      this.deps.log.info(`checkpoint retention: dropped ${dropped.length} turn(s) for ${sessionId}`);
    });
  }

  /**
   * Run one checkpoint disk task on the shared serial chain. The chain stores
   * an error-swallowing tail (one failed write must not block later writes),
   * but the RETURNED promise still rejects so callers can observe/report the
   * failure — which is why every fire-and-forget caller attaches `.catch`.
   */
  private enqueueCheckpointTask<T>(task: () => Promise<T>): Promise<T> {
    const run = this.checkpointPersistChain
      .then(() => new Promise<void>((resolve) => setImmediate(resolve)))
      .then(task);
    this.checkpointPersistChain = run.then(() => undefined, () => undefined);
    return run;
  }

  /** Atomic index write (temp + rename), serialized on its own chain. */
  persistCheckpointIndex(sessionId: string, checkpoints: readonly CheckpointUi[]): Promise<void> {
    return this.enqueueCheckpointTask(() => this.writeCheckpointIndexFile(sessionId, checkpoints));
  }

  /**
   * One raw atomic write — MUST only be called from inside a
   * `checkpointPersistChain` task (calling `persistCheckpointIndex` there
   * would deadlock by queueing behind itself).
   *
   * Temp name is pid + monotonic seq (never a fixed `${target}.tmp`): two
   * windows writing the same session index cannot overwrite each other's
   * temp file. Any failure removes that temp file before rethrowing.
   */
  private async writeCheckpointIndexFile(sessionId: string, checkpoints: readonly CheckpointUi[]): Promise<void> {
    const target = this.checkpointIndexPath(sessionId);
    await mkdir(path.dirname(target), { recursive: true });
    const tmp = `${target}.${process.pid.toString(36)}-${(tmpSeq++).toString(36)}.tmp`;
    try {
      await writeFile(tmp, serializeCheckpointIndex(checkpoints), "utf8");
      await rename(tmp, target);
    } catch (error) {
      await rm(tmp, { force: true }).catch(() => undefined);
      throw error;
    }
  }

  /**
   * Phase 1 of the restore wiring: read the persisted index (whose anchors
   * are the ORIGINAL block ids — the transcript file is lossless). Must run
   * BEFORE `reassignBlockIds` re-mints the ids; the raw list is kept for
   * {@link finalizeCheckpointIndex}. Silent no-op when the session predates
   * the feature.
   */
  async loadCheckpointIndex(sessionId: string): Promise<void> {
    this.pendingCheckpointIndex = null;
    let raw: string;
    try {
      raw = await readFile(this.checkpointIndexPath(sessionId), "utf8");
    } catch {
      return; // no index — nothing to restore
    }
    const parsed = parseCheckpointIndex(raw);
    if (!parsed || parsed.length === 0) return;
    this.pendingCheckpointIndex = { sessionId, checkpoints: parsed };
  }

  /**
   * Phase 2: after `replaceTranscript` re-minted the block ids, re-anchor the
   * loaded index to the live ids (old→new map captured by the caller around
   * the re-mint) and push the projection. No-op when phase 1 found nothing
   * or the session changed meanwhile.
   */
  finalizeCheckpointIndex(remap: ReadonlyMap<string, string>): void {
    const pending = this.pendingCheckpointIndex;
    this.pendingCheckpointIndex = null;
    if (!pending) return;
    const state = this.deps.getState();
    if (state.activeSessionId !== pending.sessionId) return;
    const reanchored = reanchorCheckpoints(pending.checkpoints, remap);
    if (reanchored.length > 0) this.deps.setCheckpoints(reanchored);
  }

  /** Drop checkpoints whose anchor user block no longer exists (truncation). */
  pruneCheckpointIndexAfterTruncation(): void {
    const state = this.deps.getState();
    const sessionId = state.activeSessionId ?? state.sessionId;
    const list = state.checkpoints ?? [];
    if (!sessionId || list.length === 0) return;
    const pruned = pruneCheckpointsForBlocks(list, state.blocks);
    if (pruned.length === list.length) return;
    this.deps.setCheckpoints(pruned);
    void this.persistCheckpointIndex(sessionId, pruned).catch((error: unknown) => {
      this.deps.log.warn(`checkpoint index persist failed for ${sessionId}: ${errorMessage(error)}`);
    });
  }

  /** Delete a session's checkpoint index directory (session deleted / pruned). */
  async removeCheckpointsForSession(sessionId: string): Promise<void> {
    await rm(path.join(this.checkpointRoot(), checkpointSessionDirName(sessionId)), {
      recursive: true,
      force: true,
    }).catch(() => undefined);
  }

  /**
   * Conversation rollback entry point: truncate the transcript at the user
   * message that opened the turn (reusing the deleteUserMessage chain incl.
   * CLI chatHistory truncation and checkpoint-index pruning). Gates mirror
   * deleteUserMessage (no mid-turn restores).
   */
  async restoreCheckpoint(userBlockId: string): Promise<void> {
    if (this.deps.isDisposed() || this.deps.isHistorySyncBusy()) return;
    const state = this.deps.getState();
    if (
      state.initializing || state.replaying || state.status === "streaming" || state.status === "connecting" ||
      state.pendingApproval || state.pendingQuestions
    ) {
      this.deps.appendNotice(vscode.l10n.t("正在生成、连接或等待确认，请先完成当前操作后再回滚"));
      return;
    }
    const sessionId = state.activeSessionId ?? state.sessionId;
    if (!sessionId) return;
    const entry = (state.checkpoints ?? []).find((c) => c.userBlockId === userBlockId);
    if (!entry) {
      this.deps.appendNotice(vscode.l10n.t("该轮没有可用的回退锚点"));
      return;
    }
    await this.deps.deleteUserMessage(userBlockId, "rollback");
  }
}