## Responsibility
覆盖宿主侧子会话汇报的归属与投递时机，以及委派扫描缓冲的有界性。

## Coupled files
`src/panel/panel.ts`、`shared/super-agent.ts`、`shared/messages.ts`、`test/vscode-stub.ts`。

## Contract
汇报只在所属主会话投递；等待提示与 pendingCount 只统计当前主会话的子会话。汇报回合必须排在用户回合之后。

## Invariants
汇报不得跨会话串台。`MAX_SUPER_SCAN_BUFFER_CHARS` 约束扫描缓冲；裁剪不得切断未收口委派块的载荷。