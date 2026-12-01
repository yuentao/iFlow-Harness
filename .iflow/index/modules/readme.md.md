## Responsibility
说明 iFlow Harness 的架构、超流与使用方式。
## Coupled files
webview/, shared/session-state.ts, src/panel/store.ts, src/acp/jsonrpc.ts, vendor/iflow-cli, vendor/iflow-fork
## Contract
状态只存在 Extension Host；WebView 渲染 snapshot 与 blockPatch。
## Invariants
执行体固定为内置裁剪 CLI，缺失入口即报错，不回退系统 CLI。