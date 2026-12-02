## Responsibility
Built-in MCP server template catalog and pure config builder for settings.

## Coupled files
Config shape matches `src/acp/protocol.ts#McpServerStdio`.

## Contract
Exports `McpCatalogField`, `McpCatalogEntry`, `MCP_CATALOG`, `catalogFieldLabel`, `buildCatalogConfig`.

## Invariants
Templates are npx-based stdio; no key-required servers. Package names verified per comment.