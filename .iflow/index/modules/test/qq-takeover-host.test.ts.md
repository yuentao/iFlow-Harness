# test/qq-takeover-host.test.ts

## Responsibility
宿主侧「远程接续」开关测试。覆盖 injectQqMainTurn、cancelAllQqMainInjections、notifyOsDecision、deliverQqMainFinalAnswer 与归档事件。

## Coupled files
`src/panel/panel.ts`, `test/vscode-stub.ts`, `vitest.config.ts`

## Contract
使用 makeContext 构造 ExtensionContext。makeWatchers 提供空 watchers。spy 归档事件 takeover_report_*。

## Invariants
start 不清空注入门，stop 设置门并取消在跑回合。断开门不持久化，仅会话切换或重建时清。
