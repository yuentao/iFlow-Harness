## Responsibility
Tests diagnosis mapping from MCP status errors to severity, action, and hint.

## Coupled files
`shared/mcp-diagnosis`

## Contract
Covers spawn, timeout, protocol, network, unknown errors, and context-token warnings.

## Invariants
Unknown or custom error kinds keep the raw error and offer only retry.