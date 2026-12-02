## Responsibility
覆盖 `SuperAgentManager` 的附件与转写投影行为：文件/图片附件注入 brief、`capTail` 截断、`SUPER_TEXT_MAX_CHARS` 上限与 210 块转写。

## Coupled files
`test/helpers/temp-dir.ts`
`src/panel/super-agent.ts`
`src/panel/worktree.ts`
`shared/super-agent.ts`
`src/acp/client.js`
`src/acp/protocol.js`
`shared/messages.js`

## Contract
本地 `FakeClient` 实现 `AcpClient` 回调；`makeRepo` 用 `git init` 建临时仓库；`beforeAll` 通过 `setSuperWorktreeRootForTests` 把 worktree 根指到 mkdtemp；超时放宽到 60000ms。

## Invariants
worktree 写盘只落在 `testWorktreeRoot` 下，`afterAll` 恢复钩子并 `removeTempDir`；附件路径从 prompt 中的 `- note.txt → ` 行解析。