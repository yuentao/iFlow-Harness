## Responsibility
宿主加固用例：覆盖 `JsonRpcPeer` 入站请求回链、`SessionRestoreService` 孤儿清理与 `SessionStore` 行为。

## Coupled files
`src/acp/jsonrpc.js`、`src/panel/session-restore.js`、`src/panel/store.js`、`src/panel/super-store.js`（mock）、`node:fs/promises`（mock）。

## Contract
以 `vi.hoisted` 提供 `rmMock`/`readdirMock`；`makeDeps()` 构造 `SessionRestoreDeps`。`describe` 块"M5 - inbound request reply chain"。

## Invariants
仅替换 `pruneUnrestorableSessions` 使用的两个 fs 缝隙。super-agent 归档缝隙保持为空以只走转录孤儿循环。`console.warn` 被 spy。