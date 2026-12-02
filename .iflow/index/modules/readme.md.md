## Responsibility
iFlow Harness for VSCode 的项目总览，说明架构、超流、功能与安全设计。

## Coupled files
`shared/session-state.ts`, `src/panel/store.ts`, `src/acp/jsonrpc.ts`, `vendor/iflow-cli`.

## Contract
说明 ACP/NDJSON 数据流、Extension Host 到 webview 的投影，以及 `src/panel/panel.ts` 的消息路由。

## Invariants
会话状态只存放在 Extension Host；执行体固定为内置裁剪 CLI。