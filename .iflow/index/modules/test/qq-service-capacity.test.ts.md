## Responsibility
测试 QqService 容量与并发：可阻塞落盘窗口下的挂槽、问题转发替换、幂等键与出站追踪上限。

## Coupled files
`src/qq/service.ts`, `src/qq/store.ts`, `src/qq/config.ts`, `src/qq/adapter/types.ts`, `shared/qq-task.ts`

## Contract
引用 `QQ_IDEMPOTENCY_TTL_MS`、`QQ_MAX_TRACKED_IDEMPOTENCY_KEYS`、`QQ_MAX_TRACKED_RECENT_OUTBOUND`、`shortTaskId`；MemoryStore 提供 `blockNextSave`。

## Invariants
落盘阻塞窗口内挂槽不重复。旧问题转发可被新转发替换。幂等与最近出站追踪按上限淘汰。
