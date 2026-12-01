## Responsibility
P-1 增量快照测试：SessionStore 全量快照与尾块补丁的分类，以及 `applyBlockPatch` 的合并语义。

## Coupled files
- src/panel/store.ts
- shared/messages.ts
- shared/session-state.ts
- src/acp/protocol.ts

## Contract
尾指纹分类决定推送全量快照或 `blockPatch`；webview 侧 `applyBlockPatch` 为纯函数。

## Invariants
合并后 host 与 webview 的 blocks 一致；toast 与删除用户消息按序推送。