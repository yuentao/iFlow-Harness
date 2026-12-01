## Responsibility
宿主侧 `super-agent-actions` 行为测试：动作块未执行时回合收尾必须留 warn 日志；执行结果以一次 hidden prompt 回注主会话。

## Coupled files
`src/panel/panel.js`、`src/panel/super-agent.js`、`shared/super-agent.js`、`shared/messages.js`、`test/vscode-stub.js`

## Contract
用 `makeContext` 造临时 storageDir 与 `PanelServices`；断言 `sendPrompt` 调用、`cancel` 回执与 toast 文案，`setConfigOverrides` 注入配置。

## Invariants