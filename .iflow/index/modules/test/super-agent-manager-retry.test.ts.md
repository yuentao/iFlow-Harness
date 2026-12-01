## Responsibility
覆盖 SuperAgentManager 的自动集成、worktree 回收、重试与队列行为。
## Coupled files
依赖 SuperAgentManager、AcpClient、SuperSessionUi、SuperReport；具体路径未在摘录中确认。
## Contract
使用 FakeClient 与真实 git 仓库驱动 spawn、自动合并、失败重试与附件落盘。
## Invariants
合并失败进入 needMerges；并发上限为 1 时第二任务排队；worktree 根由 superWorktreeRoot 决定。