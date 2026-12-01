## Responsibility
覆盖子会话合并请求宿主侧：完成未自动合并时自动发起合并；主会话忙时排队；合并由 repo 档合并子会话执行 git merge --no-ff。

## Coupled files
ChatPanel、PanelServices、SuperAgentManager、describeKeptLocalChanges、mergeBranch、previewMerge、vscode-stub。

## Contract
合并不走主会话 prompt 通道；排队的是待派发合并子会话；previewMerge/mergeBranch 不执行 mutating git verbs。

## Invariants
真实 git 建仓/worktree/merge；测试超时放宽 60000；WorkingTreeState 快照用于脏工作区判断。