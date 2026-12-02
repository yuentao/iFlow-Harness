## Responsibility
Manages panel-side multi-root workspace root selection and session add-dir inputs.

## Coupled files
Uses shared message types and `workspace-roots` helper functions.

## Contract
Exports `WorkspaceRootsService` and workspace-root state/deps interfaces.

## Invariants
`roots[0]` stays the first VS Code folder; add-dir cwd matches `ensureClient`.