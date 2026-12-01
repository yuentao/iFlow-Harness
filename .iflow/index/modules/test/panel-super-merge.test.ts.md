## Responsibility
子会话合并请求宿主侧测试：改动未能自动合并时自动派发合并子会话执行 `git merge --no-ff`；主会话忙时排队串行。

## Coupled files
`src/panel/panel.js`、`src/panel/super-agent.js`、`src/panel/worktree.js`、`shared/messages.js`、`shared/super-agent.js`、`test/vscode-stub.js`

## Contract
跑真实 git 仓库与 worktree；断言 `previewMerge`、`mergeBranch`、`describeKeptLocalChanges`、`WorkingTreeState` 快照复用与 `SuperAgentDeps` 装配。

## Invariants