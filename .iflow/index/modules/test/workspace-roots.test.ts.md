## Responsibility
Pure logic tests for workspace roots, aliases, add_dirs, @ mentions, three-state projection.

## Coupled files
Imports `src/panel/workspace-roots.js`; uses node:fs, node:os, node:path.

## Contract
Covers root collection, alias assignment, add_dirs, UI projection, selection normalization, @ mention rewrite.

## Invariants
First workspace folder stays first. Duplicate aliases get -2. Realpath failure falls back lexical. Empty input returns empty.