# test/super-worktree-recycle.test.ts

## Responsibility
端到端覆盖 Super Agent 子会话 worktree 的终态回收、脏目录闸门、maxKeep 保留上限与失败/取消不回收。

## Coupled files
- `src/panel/super-agent.ts`
- `shared/super-agent.ts`
- `src/acp/client.ts`
- `src/acp/protocol.ts`

## Contract
使用真实 git 建仓与 worktree，驱动 `SuperAgentManager.spawn`、`releaseIsolation`、`sweepStaleWorktrees` 与 `get`；`vi.setConfig` 将超时放宽到 60000。

## Invariants
`keepWorktree=false` 时删目录但保留分支并标记 released/recycled；脏工作区不删目录；failed/cancelled 不触发回收。
