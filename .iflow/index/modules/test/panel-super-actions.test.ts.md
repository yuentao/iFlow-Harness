## Responsibility
覆盖子会话管理动作 super-agent-actions 的宿主侧行为：未执行动作留警告，执行结果以 hidden prompt 回注主会话。

## Coupled files
ChatPanel、PanelServices、SuperCancelOutcome、SuperReport、SuperSessionUi、vscode-stub。

## Contract
回合收尾复核动作并记录 warn；动作回执通过 hidden prompt 回注；cancel 结果含 ok/reason。

## Invariants
未执行动作不可静默；回执只发一次；toast 与日志可观测。