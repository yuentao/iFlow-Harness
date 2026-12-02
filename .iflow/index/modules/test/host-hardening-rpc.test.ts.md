## Responsibility
覆盖 host hardening 的 inbound request reply chain 与孤立 transcript/archive 清理路径。
## Coupled files
mock `node:fs/promises` 的 `rm`/`readdir`，并依赖 `JsonRpcPeer`、`SessionRestoreService`、`SessionStore` 与 super-store 空实现。
## Contract
断言 JSON-RPC 入站请求回复链；用可控 fs 失败验证 session-restore 孤儿清理；保留真实 store 行为。
## Invariants
只替换 `pruneUnrestorableSessions` 用到的两个 fs seam；super-agent archive seam 返回空；测试不触碰真实文件系统。