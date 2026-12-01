## Responsibility
Phase 0 probe for the CLI-side memory loading contract.
## Coupled files
`test/fixtures/probe-memory-context.txt`
## Contract
Uses temporary `IFLOW_HOME`. Checks global `AGENTS.md`, project `AGENTS.md`/`IFLOW.md`, `@relative/path` imports, and legacy `memory.md`.
## Invariants
No prompt is sent. Imports built ACP client. Backs up real global memory files.