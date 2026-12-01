## Responsibility
覆盖 SuperAgentManager 会话归属过滤与归档。覆盖 cancelAll、forgetMainSession 与 worktree 清理。

## Coupled files

## Contract
验证 list 按 mainSessionId 过滤。验证 cancelAll 只影响归属会话。验证 forgetMainSession 返回 worktree 结果。

## Invariants
owner 可动态变化。归档会话仍可被 cancel 拒绝。keepWorktree 保留运行中 worktree。