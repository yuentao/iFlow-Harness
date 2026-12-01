## Responsibility
Locates the vendored iFlow CLI and builds ACP launch commands.
## Coupled files
No coupled files confirmed from excerpts.
## Contract
Exports locator types, buildAcpCommand, resolveVendoredEntry, config/binary ensure helpers, MCP flags.
## Invariants
Caches resolved CLI; launches with --experimental-acp --stream; persists resolution.