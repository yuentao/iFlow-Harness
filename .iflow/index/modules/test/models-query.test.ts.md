## Responsibility
Tests CLI settings writes, atomic replacement retries, thinking rules, kernel profile migration and OAuth retirement.

## Coupled files
Uses filesystem temp dirs, child processes, Vitest and settings helpers.

## Contract
Pins updateCliSettings, renameWithRetrySync, applyThinkingRules, migration and stale-credential behavior.

## Invariants
Writes are atomic and retried on Windows sharing errors. Stale OAuth credentials are archived.