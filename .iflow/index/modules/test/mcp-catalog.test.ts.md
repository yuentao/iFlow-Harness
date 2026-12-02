## Responsibility
Tests the shared MCP catalog: the six npx stdio templates, per-template argument building, required-field validation and remote transport shape.

## Coupled files
`shared/mcp-catalog.ts`

## Contract
Imports `MCP_CATALOG`, `buildCatalogConfig`, `catalogFieldLabel` and `McpCatalogEntry` from `shared/mcp-catalog`. Covers `filesystem`, `playwright` and a synthetic `url`-transport entry.

## Invariants
Ids are exactly `filesystem`, `playwright`, `chrome-devtools`, `memory`, `time`, `sequential-thinking`, all `stdio` with command `npx`. Missing required fields are reported in `missing`; unknown form keys never reach `args`.
