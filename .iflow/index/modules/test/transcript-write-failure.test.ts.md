## Responsibility
回归 transcript 写盘失败被静默吞掉，导致误判不可恢复、prune 回收与无条件弹「已恢复会话」。

## Coupled files
src/panel/session-persistence.ts、src/panel/session-restore.ts、shared/messages.ts、src/panel/super-store.ts

## Contract
mock node:fs/promises 的 writeFile 抛 ENOSPC；断言失败 promise 可观测、seed 写失败不弹成功不 forget、失败会话不被 prune。

## Invariants
失败记录受 TRANSCRIPT_WRITE_FAILURE_CAP 与 TRANSCRIPT_WRITE_FAILURE_TTL_MS 约束；super-store 接缝 mock 返回空列表。
