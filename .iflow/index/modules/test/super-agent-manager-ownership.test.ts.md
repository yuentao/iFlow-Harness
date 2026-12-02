## Responsibility
覆盖会话所有权与归属：按 `mainSessionId` 过滤 `list`、`archivableSessions`、`cancelAll` 的归属范围、`forgetMainSession` 对 worktree 的处理。

## Coupled files
`test/helpers/temp-dir.ts`
`src/panel/super-agent.ts`
`src/panel/worktree.ts`
`shared/super-agent.ts`
`src/acp/client.js`
`src/acp/protocol.js`
`shared/messages.js`

## Contract
`makeManager` 接受 owner 解析函数以便中途切换归属；`reportPrompt` 在所有权变更后重算；`keepWorktree` 选项保留 worktree。

## Invariants
归属切换后旧 owner 的 `list` 不再返回已迁移会话；`forgetMainSession` 返回的 worktree 区分存活与归档。