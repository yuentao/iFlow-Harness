## Responsibility
覆盖 M5/M6 加固的 RPC 回复链、会话恢复与孤儿清理。

## Coupled files
src/acp/jsonrpc.js、src/panel/session-restore.js、src/panel/store.js、src/panel/super-store.js。

## Contract
使用 JsonRpcPeer、SessionRestoreService、SessionStore；mock fs 与 super-store 接缝。

## Invariants
孤儿清理的 rm 调用确定性失败；只走 transcript 孤儿循环；日志与持久化依赖被 mock。