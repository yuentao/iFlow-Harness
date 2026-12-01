# test/mcp-card.test.tsx

## Responsibility
jsdom tests for the `McpSection` card: server add/save, catalog templates, scope switching, truncation and error alerts.

## Coupled files
`webview/src/components/McpCard.tsx`, `webview/src/components/mcp-servers.ts`, mocked `webview/src/store.ts`.

## Contract
Asserts `saveMcpServers` payloads, `__proto__` and `constructor` name handling, tab headings and `role="alert"`.

## Invariants
A `ResizeObserver` stub replaces the missing jsdom global. Disk-truth replies arrive as `mcpServers` window messages.