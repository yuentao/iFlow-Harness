## Responsibility
管理会话 state、发送序号 promptSeq 与乐观切换锁 pending。

## Coupled files
- webview/src/store/runtime.ts
- webview/src/store/types.ts

## Contract
导出 SessionSlice 与 createSessionSlice；提供 beginPending、clearPending；PENDING_TIMEOUT_MS 控制超时。

## Invariants
beginPending 先清理旧计时器再设锁；超时后 pending 置 null；clearPending 清理计时器。