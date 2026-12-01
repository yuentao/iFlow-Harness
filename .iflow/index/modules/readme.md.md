## Responsibility
说明 iFlow Harness for VSCode 的三层架构、超流体协作模型与核心功能。

## Coupled files
说明文档引用 shared/session-state.ts、src/panel/panel.ts、src/panel/store.ts、src/acp/jsonrpc.ts。

## Contract
说明 Extension Host 持有状态真值、webview/ 仅作渲染投影及内置 CLI 固定入口规则。

## Invariants
会话状态只存于 Extension Host；执行体固定解析内置裁剪 CLI，不回退系统路径或外部 CLI。