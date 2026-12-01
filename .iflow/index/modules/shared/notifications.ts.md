## Responsibility
Pure OS notification gating for approval, question, completion, child-done, and super-report events.
## Coupled files
No coupled paths confirmed in provided outline.
## Contract
Exports event/gate types, throttle/cooldown constants, `osNotifyAllowed`, `gateOsNotification`.
## Invariants
Approval and question are approval-tier events; focus and duplicate checks block toasts.