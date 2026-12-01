# test/mcp-catalog.test.ts

## Responsibility
Checks `MCP_CATALOG` templates and `buildCatalogConfig` arg assembly, required fields and unknown-key rejection.

## Coupled files
`shared/mcp-catalog.ts` exports `MCP_CATALOG`, `buildCatalogConfig`, `catalogFieldLabel` and the `McpCatalogEntry` type.

## Contract
Six npx stdio templates; filesystem appends a trimmed directory; field-less templates keep base args; url transport builds.

## Invariants
Unknown form keys are ignored, never spliced into args. Missing required fields are reported in `missing`.