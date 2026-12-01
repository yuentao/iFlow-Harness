## Responsibility
Tests QQ active-lease takeover, waiting, and cross-window Memento behavior.
## Coupled files
## Contract
Two windows share globalState; stale leases allow takeover, fresh leases show wait.
## Invariants
Takeover must not write `iflow.qq.enabled`; toast actions use lease action ids.