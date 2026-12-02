## Responsibility
Tests QQ lease acquisition across shared global state and two simulated windows.

## Coupled files
Uses QqHost, ChatPanel, shared qq-lease helpers, and shared message action ids.

## Contract
Asserts conflict toasts, takeover actions, lease TTL, and window-specific state updates.

## Invariants
Takeover stops the other window bot; stale leases do not block fresh hosts.