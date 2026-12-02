## Responsibility
Tests MCP catalog templates and `buildCatalogConfig` argument construction.

## Coupled files
`shared/mcp-catalog`.

## Contract
Covers six npx `stdio` templates, filesystem args, required fields, unknown form keys, and url transport.

## Invariants
Unknown form keys are ignored. Field-less templates round-trip base args. Remote templates are builder-supported.