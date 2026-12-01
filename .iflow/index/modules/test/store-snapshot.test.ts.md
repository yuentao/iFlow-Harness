## Responsibility
验证 `SessionStore` 的 P-1 增量快照：全量锚点与 `blockPatch` 尾补丁分类、webview 合并。

## Coupled files
导入 `src/panel/store`、`shared/messages`、`shared/session-state`、`src/acp/protocol` 与 `vitest`。

## Contract
覆盖推送消息、块补丁、工具回滚、toast、计划模式过滤、删除用户消息。

## Invariants
`applyBlockPatch` 为纯函数；版本或锚点不匹配时安全合并；消息序列稳定。