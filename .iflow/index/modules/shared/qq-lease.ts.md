## Responsibility
Implements QQ active-lease ownership with TTL, heartbeat, PID probing, and renewal checks.
## Coupled files
No coupled repo path confirmed from the provided outline.
## Contract
Exports lease constants, types, PID probe helpers, decision functions, and `createQqLeaseController`.
## Invariants
Lease key is `iflow.qq.activeLease`; TTL is 15,000 ms; heartbeat is 5,000 ms.