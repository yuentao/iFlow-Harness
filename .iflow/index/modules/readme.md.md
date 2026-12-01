## Responsibility
介绍扩展的三层架构、超流体机制与使用方式。

## Coupled files
docs/init-ai-first-index-design.md, src/acp/jsonrpc.ts, shared/session-state.ts, src/panel/store.ts, vendor/iflow-fork

## Contract
三层单向数据流；执行体固定为内置裁剪 CLI；协议层零 VSCode 依赖。

## Invariants
会话状态只存在于 Extension Host；`resolveVendoredEntry` 缺失即报错，不回退。