## Responsibility
覆盖自动集成、spawnMerge、merge 备份与合并会话清理。
## Coupled files
src/panel/super-agent.js；src/panel/worktree.js；shared/super-agent.js；shared/messages.js。
## Contract
真实 git 临时仓库与 FakeClient 驱动 spawnMerge、merge 备份和 cleanup。
## Invariants
合并请求进入 needMerges；备份写入测试备份根；merge-noop 结束集成；merge 会话可清理。