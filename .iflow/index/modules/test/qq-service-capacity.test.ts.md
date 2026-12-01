## Responsibility
覆盖 QqService 容量与并发：落盘阻塞窗口、问题转发挂槽、幂等键与最近出站上限。

## Coupled files

## Contract
使用 MemoryStore.blockNextSave 放大挂槽与 await 窗口；覆盖 forwardQuestionToTask、forwardMainTaskQuestion；校验 QQ_IDEMPOTENCY_TTL_MS、QQ_MAX_TRACKED_IDEMPOTENCY_KEYS、QQ_MAX_TRACKED_RECENT_OUTBOUND。

## Invariants
旧问题转发不覆盖新转发；过期任务不复活；内存归档保持事件与索引。