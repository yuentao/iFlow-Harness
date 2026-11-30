## Responsibility
Gates OS notifications by setting, focus, throttle, and content cooldown.
## Coupled files
No repo-relative imports confirmed in excerpt.
## Contract
Exports notification types, throttle/cooldown constants, osNotifyAllowed, initOsNotifyGate, gateOsNotification.
## Invariants
Throttle is 5_000 ms; content cooldown is 60_000 ms; approval/question are tiered.