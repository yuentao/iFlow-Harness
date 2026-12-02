## Responsibility
Component tests `McpSection` and MCP server helpers for add, save, catalog, refresh, scope, and field preservation.

## Coupled files
`webview/src/components/McpCard.tsx`, `webview/src/components/mcp-servers.ts`, `webview/src/store`, `webview/src/i18n`.

## Contract
Simulates `mcpServers` messages, button clicks, form input, and status replies.

## Invariants
Unknown fields are preserved. `__proto__` and `constructor` names are handled. Narrow-panel labels truncate safely.