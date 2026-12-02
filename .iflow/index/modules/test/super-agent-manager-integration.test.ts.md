## Responsibility
覆盖真实 git 集成链路：`spawnMerge`、自动合入、`setMergeBackupRootForTests` 备份目录、manual 集成待批与清理。

## Coupled files
`test/helpers/temp-dir.ts`
`src/panel/super-agent.ts`
`src/panel/worktree.ts`
`shared/super-agent.ts`
`src/acp/client.js`
`src/acp/protocol.js`
`shared/messages.js`

## Contract
`makeRepo`/`git`/`gitOut` 封装 git 调用；`needMerges` 收集待合入请求；备份目录在 mkdtemp 的 `testBackupRoot` 下断言。

## Invariants
用例走真实 git 命令（`commit`、`merge`、`merge-noop`），超时按文件放宽到 60000ms；临时目录在 `afterAll` 删除。