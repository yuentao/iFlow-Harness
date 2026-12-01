## Responsibility
Direct tests for `WorkspaceRootsService`; source-level wiring lock on `panel.ts`.

## Coupled files
Reads `src/panel/panel.ts`; imports `src/panel/workspace-roots-service.js`.

## Contract
Constructs service with fake deps. Pins cwd anchor, applied three-state, add_dirs cwd, empty-selection normalization.

## Invariants
First VSCode root stays index 0. Panel must delegate to service. Service must not import panel.