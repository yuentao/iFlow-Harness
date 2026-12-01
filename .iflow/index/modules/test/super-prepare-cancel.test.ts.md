## Responsibility
回归准备期取消：worktree 建到一半取消时 isolation 在终态守卫前写回，不留孤儿隔离。
## Coupled files
`src/panel/super-agent.js`、`src/panel/worktree.js`、`shared/super-agent.js`
## Contract
mock worktree 层用门闩卡住 createWorktree；其余真实实现；用 SuperAgentManager spawn 与取消。
## Invariants
取消后 isolation 写回记录；createClient 不应被调用；临时目录清理。