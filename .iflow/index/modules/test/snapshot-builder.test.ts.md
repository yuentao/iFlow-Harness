## Responsibility
锁定 `buildSnapshotMessage` 的纯快照/尾块装配：全量快照、增量 blockPatch、锚点与语言字段。

## Coupled files
- src/panel/snapshot-builder.ts
- shared/messages.ts
- shared/super-agent.ts

## Contract
`buildSnapshotMessage(input)` 返回快照或尾块消息，`message.type` 为 `snapshot`。

## Invariants
快照 state 为浅拷贝且 `blocks` 保持同引用；`blockVersion` 由调用方盖章；输入 state 不被修改。