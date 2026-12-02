# test/transcript-write-failure.test.ts

## Responsibility
覆盖 transcript 写盘失败的可见性、恢复 seed 失败处理，以及失败/刚恢复会话不被 prune 回收。

## Coupled files
- `src/panel/session-persistence.ts`
- `src/panel/session-restore.ts`
- `shared/messages.ts`

## Contract
以 `vi.mock("node:fs/promises")` 注入 ENOSPC 错误，驱动 `SessionPersistenceService.enqueueTranscriptWrite`、`TranscriptWriteFailureTracker`、`SessionRestoreService.restoreSession` 与 `pruneUnrestorableSessions`。

## Invariants
写入失败可观测而非静默吞掉；seed 写失败时提示失败且不 forget；失败记录受 `TRANSCRIPT_WRITE_FAILURE_CAP` 与 `TRANSCRIPT_WRITE_FAILURE_TTL_MS` 约束。
