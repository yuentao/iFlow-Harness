## Responsibility
Bridges QQ tasks, leases, settings and session projections into the panel host.
## Coupled files
Uses QQ task store, lease host, adapter types and session state helpers.
## Contract
Exports `QQ_TASK_PROJECTION_LIMIT`; other exports not fully confirmed.
## Invariants
Task projection is capped at 100; bridge stop timeout is two seconds.