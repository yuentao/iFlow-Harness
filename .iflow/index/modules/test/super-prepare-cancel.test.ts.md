## Responsibility
回归准备期取消不留孤儿隔离。用门闩卡住 worktree 创建，验证 isolation 写回顺序。
## Coupled files
依赖 src/panel/super-agent.js、src/panel/worktree.js 与 shared/super-agent.js。
## Contract
mock worktree 层让 createWorktree 挂在门闩上。取消在 worktree 已建、isolation 未写回窗口触发。
## Invariants
终态守卫前写回 isolation。取消后不创建 client。测试结束清理临时根目录。