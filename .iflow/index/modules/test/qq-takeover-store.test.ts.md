## Responsibility
验证 webview store 对 host `qqTakeoverState` 消息的远程接续内存态同步。

## Coupled files
`webview/src/store.ts`

## Contract
`applyHostMessage` 处理 `qqTakeoverState` 时，仅改内存态 `remoteTakeover`。连续 start/stop 回推正确翻转。

## Invariants
`remoteTakeover` 不进快照、不持久化。测试用真实 store，无 mock。
