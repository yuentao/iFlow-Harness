## Responsibility
覆盖并发上限、排队、cleanup 门控与 commit-gated dispose 行为。
## Coupled files
src/panel/super-agent.js；src/panel/worktree.js；shared/super-agent.js；shared/messages.js。
## Contract
用 FakeClient 与临时 git 仓库验证并发上限、排队和 cleanup。
## Invariants
超过上限的 spawn 排队；commit 未完成时 cleanup 拒绝；清理后 worktree 移除。