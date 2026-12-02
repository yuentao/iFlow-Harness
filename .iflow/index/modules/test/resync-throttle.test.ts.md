## Responsibility
验证 webview resync 节流补发：1s 窗口内 unanchorable `blockPatch` 的 `ready` 不丢失。

## Coupled files
`webview/src/store`、`shared/messages`。

## Contract
mock `acquireVsCodeApi` 的 `postMessage`，用 fake timers 统计 `ready` 消息。

## Invariants
首次失配立即触发；窗口内第二次失配在边界补发一次；整窗突发只补一次。