## Responsibility
Memory curation scheduler: interval/capacity triggers, cooldown, failure tracking, idle gating, timer lifecycle.

## Coupled files
- src/memory/files.ts
- src/memory/maintenance.ts

## Contract
Exports scheduler constants/types, capacityCooldownMs, loadState, saveState, MaintenanceScheduler.

## Invariants
Timer handles are unref'd. start() is idempotent. Manual run bypasses enabled/idle/interval/capacity gates.