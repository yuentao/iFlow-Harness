# test/memory-service.test.ts

## Responsibility
Tests MemoryService state broadcasts, saves, conflicts, injected context, extraction, rewrite/archive/restore.

## Coupled files
Imports `shared/messages.js`, `vitest`, and node built-ins; exercises `MemoryService` behavior.

## Contract
Covers state UI, saves/conflicts, AGENTS/IFLOW files, injected context, extraction review, rewrites.

## Invariants
Conflicts are reported; backups restore content; empty workspace still yields state; knowledge index manifest is read.