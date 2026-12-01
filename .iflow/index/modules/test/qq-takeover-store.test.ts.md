## Responsibility
验证 webview store 对 qqTakeoverState 主机消息的远程接续状态同步。
## Coupled files
webview/src/store
## Contract
调用 useChat.applyHostMessage 翻转 remoteTakeover 内存态，不写入快照或持久化。
## Invariants
连续 start/stop 回推正确翻转按钮与冻结门；remoteTakeover 只存在内存态。