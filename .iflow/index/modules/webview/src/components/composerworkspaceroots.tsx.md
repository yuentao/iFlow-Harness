## Responsibility
Multi-repo target-root selector for new sessions.

## Coupled files
Imports `lucide-react`, `../../../shared/messages`, `../i18n`, `./ui`.

## Contract
Exports `ComposerWorkspaceRootsProps`, `ComposerWorkspaceRoots`; props are `workspaceRoots`, `send`.

## Invariants
Returns null with one root; refuses deselecting last root; sends `setSessionRoots`; pending changes show a chip.