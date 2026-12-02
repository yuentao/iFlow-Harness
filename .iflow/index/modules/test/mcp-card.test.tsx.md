## Responsibility
UI tests for `McpSection` in `McpCard`: add/save flows, scope tabs, transport rows, catalog rendering, truncation and field preservation.

## Coupled files
`webview/src/components/McpCard.tsx`, `webview/src/components/mcp-servers.ts`, `webview/src/store.ts`, `webview/src/i18n.ts`

## Contract
Imports `McpSection`, `entriesToServers` and `sameMcpServers`. Dispatches `message` events of type `mcpServers` with `global`/`project`/`error`. Sends `saveMcpServers` through the mocked `useChat`; stubs `ResizeObserver` and `t`.

## Invariants
Servers named `__proto__` or `constructor` survive `entriesToServers` as plain keys. Unknown fields are preserved verbatim and shown in a field label. The project tab stays disabled when `project` is null.
