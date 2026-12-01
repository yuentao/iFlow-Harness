## Responsibility
验证 `buildSnapshotMessage` 的纯快照与尾块组装，固定推送线格式。

## Coupled files
导入 `vitest`、`src/panel/snapshot-builder`、`shared/messages`、`shared/super-agent`。

## Contract
覆盖空会话全量快照、流式尾补丁、版本戳、语言与锚点字段。

## Invariants
快照壳复制但 `blocks` 保持引用；版本与状态字段按输入保留。