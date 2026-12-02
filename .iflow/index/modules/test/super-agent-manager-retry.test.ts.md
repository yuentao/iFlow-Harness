## Responsibility
覆盖 SuperAgentManager 的重试、排队、worktree 回收与自动合并集成场景。

## Coupled files
`src/acp/client.js`、`src/acp/protocol.js`、`shared/messages.js`。

## Contract
用 FakeClient 与真实 git 临时仓库驱动公开 API，断言会话状态、报告与提示词。

## Invariants
临时工作树根目录需清理；真实 git 操作在 CI 并发下保持隔离。