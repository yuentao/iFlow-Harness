## Responsibility
UI tests for `McpSection` MCP server editing, catalog use, and status rendering.

## Coupled files
`webview/src/components/McpCard`, `webview/src/components/mcp-servers`, `webview/src/store`, `webview/src/i18n`

## Contract
Covers add/save/catalog tabs, prototype-like server names, disk-truth replies, and long labels.

## Invariants
`entriesToServers` handles `__proto__` and `constructor` names without pollution.