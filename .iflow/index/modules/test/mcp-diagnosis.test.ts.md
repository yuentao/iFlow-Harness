## Responsibility
Vitest coverage for MCP diagnosis advice derived from status errors and context-token warnings.
## Coupled files
`shared/mcp-diagnosis` supplies `diagnoseMcpServer` and hint constants.
## Contract
Asserts severity, action and hint for spawn, timeout, protocol, network and unknown failures.
## Invariants
Unknown/custom kinds fall back to retry with null hint; context warning threshold and schema-omitted hint are honored.