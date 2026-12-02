## Responsibility
Owns QQ host lifecycle: runtime/lease, settings sync, startup gate, dispatch and final-report rescue in the panel.
## Coupled files
- src/panel/qqbot-host.ts
## Contract
Exports QqHost plus QQ_TASK_PROJECTION_LIMIT, health/cap helpers, report sanitizers, callbacks/runtime types.
## Invariants
Caps task projection at 100; keeps rescue timers, debounce constants and health restart limit stable.