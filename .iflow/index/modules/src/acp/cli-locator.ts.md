## Responsibility
Locates iFlow CLI runtime, vendored entry, Node executable, and persists locator cache.

## Coupled files
None confirmed from the provided excerpt.

## Contract
Exports locator persistence, buildAcpCommand, config/executable helpers, MCP allowlist constants, and command/path types.

## Invariants
Node probe requires major >= 20; MCP allowlist uses sentinel flag; cache hydration/persistence is optional.