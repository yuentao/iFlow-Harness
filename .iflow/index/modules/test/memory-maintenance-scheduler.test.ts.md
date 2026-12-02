# test/memory-maintenance-scheduler.test.ts

## Responsibility
Tests maintenance scheduler timers, manual runs, state persistence, failure limits.

## Coupled files
Imports `src/memory/maintenance-scheduler.js`, `src/memory/maintenance.js`, `vitest`, and node built-ins.

## Contract
Covers timer scheduling, idle gating, manual run serialization, state save/load, failure cap.

## Invariants
Runs do not overlap; state persists; failure limit stops scheduling.