## Responsibility
Pure QQ panel wiring logic for restart decisions, workspace-root changes, polling, and status checks.
## Coupled files
shared/super-status.ts
## Contract
Exports QQ_SETTLE_POLL_MS, QQ_CONNECTION_FIELDS, restart/workspace planners, and super-status predicates.
## Invariants
Only enabled connection-field changes require service restart; other config fields hot-update.