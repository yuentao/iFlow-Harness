## Responsibility
回归测试 SuperAgentManager 准备期取消，确保不留下孤儿隔离记录。
## Coupled files
导入 node:fs、node:os、node:path、vitest、shared/super-agent.js、src/panel/super-agent.js，并 mock src/panel/worktree.js。
## Contract
无导出；用门闩挂起 createWorktree，构造 worktree 已建好但 isolation 未写回的窗口。
## Invariants
取消后 isolation 在终态守卫之前写回记录；不创建 client；测试结束清理临时根目录。