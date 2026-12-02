## Responsibility
Vitest coverage for memory-file discovery across global, workspace and nested scopes.
## Coupled files
`src/memory/discovery.js` supplies `discoverMemoryFiles`; tests use temporary home and workspace roots.
## Contract
Asserts ordering, scope/role metadata, injection/editability flags, recursive matches, worktree and hidden handling.
## Invariants
Global `AGENTS.md`, `IFLOW.md` and legacy `memory.md` are classified; project ancestors precede recursive matches.