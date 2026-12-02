## Responsibility

宿主侧回归测试：子会话完成但改动未自动合并时的合并请求与合并子会话派发。

## Coupled files

`src/panel/panel.ts`
`src/panel/super-agent.ts`
`src/panel/worktree.ts`
`shared/messages.ts`
`shared/super-agent.ts`
`test/vscode-stub.ts`

## Contract

跑真实 git 建仓、worktree 与 `git merge --no-ff`。导入 `SuperAgentManager`、`describeKeptLocalChanges`、`mergeBranch`、`previewMerge`。

## Invariants

合并不走主会话 prompt 通道，由 repo 档合并子会话执行。排队的是待派发的合并子会话而非提示词。按文件放宽 testTimeout 到 60000。
