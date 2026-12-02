## Responsibility
Pure-logic tests for root collection, alias assignment, session root subset, mention rewrite, and projection three-state.

## Coupled files
Imports `../src/panel/workspace-roots.js`, node:fs, node:os, node:path, and vitest.

## Contract
Covers `collectWorkspaceRoots`, `buildWorkspaceRootsUi`, `rewriteRootMentions`, and `workspaceRootsFrom`.

## Invariants
Realpath dedupe keeps first root; other roots sort case-insensitively; duplicate aliases suffix; failed realpath falls back lexical.