## Responsibility
Pure-logic tests for the multi-root MVP root list, alias allocation, session target-root subset, @-mention root prefix rewrite, and the three-state projection. No disk access.

## Coupled files
Imports from `src/panel/workspace-roots.ts`: `collectWorkspaceRoots`, `workspaceRootsFrom`, `aliasForRootPath`, `buildAddDirs`, `buildWorkspaceRootsUi`, `normalizeSelection`, `rewriteRootMentions`.

## Contract
Asserts realpath dedupe keeps first workspace folder at index 0. Asserts stable case-insensitive sort of remaining roots. Asserts duplicate aliases get numeric suffixes (`web`, `web-2`).

## Invariants
Realpath failure falls back to the lexical path and drops no root. Empty input yields empty list. Output uses injected realpath.
