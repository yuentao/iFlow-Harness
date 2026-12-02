## Responsibility
覆盖 SuperAgentManager 的真实 git 集成与重试路径：建仓、worktree、自动合并、并发上限与任务排队。

## Coupled files
- `src/panel/super-agent.ts`
- `shared/messages.ts`
- `test/helpers/temp-dir.ts`

## Contract
通过 FakeClient 与 makeManager 装配 manager，驱动 spawn、session、report、transcript 回调并断言状态与提示文本。

## Invariants
真实 git 操作在临时目录内完成；测试依赖 `test/helpers/temp-dir.ts` 清理临时根目录。