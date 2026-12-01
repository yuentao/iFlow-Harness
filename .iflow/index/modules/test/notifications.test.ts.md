## Responsibility
Unit tests for OS notification policy and gating.

## Coupled files
Uses shared notifications helpers and Vitest.

## Contract
Covers osNotifyAllowed, isUserWatching, initOsNotifyGate and gateOsNotification.

## Invariants
Unknown settings fail closed. Duplicate and cooldown limits are enforced.