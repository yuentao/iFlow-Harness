# test/memory-maintenance-meta.test.ts

## Responsibility
Tests maintenance sidecar load/save, fact fingerprints, touch counts, pruning.

## Coupled files
Imports `src/memory/maintenance-meta.js`, `node:fs`, `node:os`, `node:path`, `vitest`.

## Contract
Covers empty/corrupt/version rejection, malformed fact filtering, fingerprints, touch, prune.

## Invariants
Missing/corrupt sidecars yield version 1 empty facts; valid facts persist; pruned keys drop.