## Responsibility
说明 iFlow Harness for VSCode 的架构、功能与使用方式。
## Coupled files
shared/session-state.ts、src/panel/store.ts、src/acp/jsonrpc.ts 描述核心数据流。
## Contract
Webview 只渲染快照；会话真值保存在 Extension Host。
## Invariants
执行体固定为内置裁剪 CLI；协议层不依赖 VSCode。