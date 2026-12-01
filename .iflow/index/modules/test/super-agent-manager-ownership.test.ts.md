## Responsibility
覆盖主会话归属、归档、按主会话取消与遗忘、worktree 清理。
## Coupled files
src/panel/super-agent.js；src/panel/worktree.js；shared/super-agent.js；shared/messages.js。
## Contract
通过可切换 owner 的 FakeClient 验证归档、取消与 forgetMainSession。
## Invariants
cancelAll 仅作用于指定 mainSessionId；归档会话可取消；forgetMainSession 返回 live/archived worktrees；owner 切换后 list 隔离。