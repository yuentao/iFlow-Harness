# test/memory-scope-loader.test.ts

## Responsibility
Tests memory-scope MOD loader, schema, target selection, settings fallback, env switch.

## Coupled files
Imports `vendor/iflow-fork/bundle/memory-scope-loader.cjs`; reads `vendor/iflow-fork/bundle/iflow.js`; uses `vitest`.

## Contract
Covers anchor registration, `fact` required, optional `scope`, global/project paths, traversal rejection, settings fallback.

## Invariants
`IFLOW_MEMORY_SCOPE=0` returns upstream; missing writer declines; `AGENTS.md` fallback without settings.