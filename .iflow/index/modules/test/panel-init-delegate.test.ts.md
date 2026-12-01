## Responsibility
测试 /init 索引委派、进度消息、跳过/重入与 AGENTS.md 更新。
## Coupled files
ChatPanel、runIndexGeneration、init-index、vscode-stub、rm-temp-dir。
## Contract
覆盖 initIndexProgress 状态、跳过定时器、并发 /init 与系统提示。
## Invariants
脏记忆仓库的 AGENTS.md 只更新一次；失败进度会发布；重入复用 initIndexRunId。