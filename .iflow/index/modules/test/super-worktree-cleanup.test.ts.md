## Responsibility
验证 Super Agent 隔离释放与残留清扫：无提交也释放、失败不误标、脏目录保留、并入则删/未并入则留。

## Coupled files
`src/panel/super-agent.ts`, `src/panel/worktree.ts`

## Contract
真实 git 临时仓库；导入 `SuperAgentManager`、`removeWorktree`；通过 Internals 访问 `releaseIsolation`、`sweepStaleWorktrees`。

## Invariants
无独有提交时 `released=true` 且删除目录与分支。释放失败不误标并安排有限次重试。脏工作目录保留目录与分支。