## Responsibility
QQ 面板接线层单测：覆盖启动/停止竞态、配置动作、任务投影裁剪、入站消息强制转换与设置变更同步。

## Coupled files
`src/panel/panel.ts` — ChatPanel、capQqTaskProjection、isQqHealthHealthy。
`src/qq/config.ts` — QqConfig。
`src/qq/settings-host.ts` — QqSettingsIo。
`test/vscode-stub.ts` — 配置覆盖与临时目录。

## Contract
以 makeContext / makeWatchers / makeIo 构造注入式环境，adapter 与 owner 由测试桩提供。

## Invariants
停止流程使用 gated close Promise 控制时序。toast 由 store.sendToast 桩捕获断言。
