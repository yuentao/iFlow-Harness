## Responsibility
Project overview covering ACP architecture and super-agent workflow.

## Coupled files
`shared/session-state.ts`, `src/panel/store.ts`, `src/acp/jsonrpc.ts`

## Contract
Extension Host owns session state; webview renders snapshots and sends user actions.

## Invariants
Protocol layer has zero VSCode dependency; imports use `.js` extensions.