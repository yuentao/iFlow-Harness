## Responsibility
Direct unit tests for `WorkspaceRootsService`. Uses fake deps only: no ChatPanel, no disk. Locks panel.ts wiring at source level.

## Coupled files
`test/workspace-roots-service.test.ts` reads `src/panel/panel.ts` and `src/panel/workspace-roots-service.ts`. Imports types from `shared/messages.ts`.

## Contract
Pins first VSCode root at index 0 (cwd anchor). Pins the `applied` three-state rule. Pins `add_dirs` cwd sourcing. Pins 'empty selection means full roots' normalization.

## Invariants
`src/panel/workspace-roots-service.ts` must not import `src/panel/panel.ts`. `src/panel/panel.ts` must delegate to the service. Storage key is `iflow.sessionRoots`.
