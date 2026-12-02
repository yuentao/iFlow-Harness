## Responsibility
波次聚合纯逻辑的 node 单测：分组、分层、统计、诊断与纯度。

## Coupled files
依赖 `shared/super-agent.js` 与 `shared/super-board.js`；使用 vitest。

## Contract
覆盖分组、波次聚合、聚合构建、诊断、计数与用量辅助函数。

## Invariants
纯函数：不改入参、不返回可变共享引用；空输入得空聚合；兼容旧会话。