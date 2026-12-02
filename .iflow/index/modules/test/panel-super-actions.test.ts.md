## Responsibility

宿主侧回归测试：钉住子会话管理动作 `super-agent-actions` 的可观测性与回执行为。

## Coupled files

`src/panel/panel.ts`
`src/panel/super-agent.ts`
`shared/super-agent.ts`
`shared/messages.ts`
`test/vscode-stub.ts`

## Contract

构造 `ChatPanel` 与 `PanelServices` 假实现。断言回合收尾复核留下 warn 日志、动作结果以一次 hidden prompt 回注主会话。

## Invariants

动作块未执行时必须留痕，不得零日志零 toast。回执每轮只注入一次，防止主会话重复发同一动作。
