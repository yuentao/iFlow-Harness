## Responsibility
回归 transcript 写盘失败可观测、恢复 seed 失败与 prune 保护。
## Coupled files
src/panel/session-persistence.js、src/panel/session-restore.js、src/panel/super-store.js、shared/messages.js
## Contract
覆盖 enqueueTranscriptWrite、TranscriptWriteFailureTracker、restoreSession、pruneUnrestorableSessions。
## Invariants
写失败 promise 可观测；恢复 seed 失败不弹成功/不 forget；失败或刚恢复会话不被 prune；记录有上限与 TTL。