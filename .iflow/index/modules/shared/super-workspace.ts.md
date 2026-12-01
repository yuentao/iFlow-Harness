## Responsibility
Plans and resolves the Super workspace root with configured and builtin candidates.
## Coupled files
No coupled files confirmed from excerpts.
## Contract
Exports workspace plan/resolution types, isAbsoluteWorkspacePath, planSuperWorkspaceRoot, resolveSuperWorkspaceRoot.
## Invariants
Configured roots tried before builtin; failures carry fallback; absolute paths recognized.