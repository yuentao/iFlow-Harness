## Responsibility
宿主侧会话存储：持有 `SessionState`，应用协议事件，节流推送快照到 WebView。

## Coupled files
`src/panel/snapshot-builder.ts`、`shared/session-state.ts`、`shared/messages.ts`、`src/acp/protocol.ts`、`shared/error-advice.js`

## Contract
导出 `SessionStore`；状态变更经 `shared/session-state.js` reducer，快照经 `buildSnapshotMessage` 生成。

## Invariants
状态初始自 `initialSessionState()`；toast 带自增 id；快照推送节流。