## Responsibility
真实 webview store 的 jsdom 测试：校验 `qqTakeoverState` 消息只翻转内存态 `remoteTakeover`，无 mock。
## Coupled files
`../webview/src/store`；依赖 vitest。
## Contract
调用 `useChat.setState`、`useChat.getState().applyHostMessage`，发送 `{ type: 'qqTakeoverState', active }`。
## Invariants
`active: true/false` 对应 `remoteTakeover` 为 true/false；该状态不进快照、不持久化。