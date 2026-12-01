## Responsibility
Provides built-in MCP server templates and builds `mcpServers` config from form values.

## Coupled files
`src/acp/protocol.ts` referenced in comment; no import confirmed.

## Contract
Exports `McpCatalogField`, `McpCatalogEntry`, `MCP_CATALOG`, `catalogFieldLabel`, `buildCatalogConfig`.

## Invariants
Pure data/builder; npx-based stdio templates; no key-required servers; config matches CLI `mcpServers` contract.