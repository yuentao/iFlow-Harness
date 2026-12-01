## Responsibility
Converts MCP server maps to editable rows and compares submitted payloads.

## Coupled files
No confirmed coupled file.

## Contract
Exports McpEntry, serversToEntries, entriesToServers, sameMcpServers.

## Invariants
Own keys only, including __proto__. Empty or duplicate names throw. Comparison canonicalizes object key order.