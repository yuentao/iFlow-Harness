## Responsibility
Computes child-session tool and MCP allowlists without VSCode dependencies.
## Coupled files
No coupled files confirmed from excerpts.
## Contract
Exports normalizeAllowlist, buildChildSessionSettings, effectiveMcpServerNames, trust variants.
## Invariants
Empty allowlists mean no restriction; returns undefined settings or names.