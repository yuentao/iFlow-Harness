# src/memory/maintenance-meta.ts

## Responsibility
Sidecar metadata for memory maintenance: fact first/last seen times and usage counters under memory home.

## Coupled files
Imports `node:path`, `./extract.js`, `./files.js`; stores `memory-maintenance/meta.json`.

## Contract
Exports maintenance path constants, meta types, `emptyMeta`, `factFingerprint`, and load/save/touch/prune functions.

## Invariants
Sidecar path is `<memoryHome>/memory-maintenance/meta.json`. Keys are sha256 of normalized text; malformed entries drop.