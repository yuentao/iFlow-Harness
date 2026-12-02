## Responsibility
Direct tests for `WorkspaceRootsService` with fake deps; source-level wiring lock on `panel.ts`.

## Coupled files
Imports `../shared/messages.js`, `../src/panel/workspace-roots-service.js`, and vitest; reads `../src/panel/panel.ts`.

## Contract
Pins root index 0, `applied` three-state, `add_dirs` cwd sourcing, and empty-selection full-roots normalization.

## Invariants
`panel.ts` must delegate to the service; service must not import `panel.ts`; behaviour stays equivalent.