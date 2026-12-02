## Responsibility
One source of truth for workspace root directories and the session-level root subset, plus display aliases for each root.

## Coupled files
Imports `node:path`, `node:fs` (`realpathSync`) and the `WorkspaceRootUi` type from `shared/messages.js`.

## Contract
Exports `collectWorkspaceRoots`, `workspaceRootsFrom`, `normalizeSelection`, `buildAddDirs`, `rewriteRootMentions`, `buildWorkspaceRootsUi`, `aliasForRootPath`.

## Invariants
First workspace folder keeps index 0; only remaining roots are sorted. Realpath helpers accept an injected `realpath` so tests touch no disk.