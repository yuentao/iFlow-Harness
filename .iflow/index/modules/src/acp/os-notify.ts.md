## Responsibility
Cross-platform OS notification helpers for terminal and desktop notifiers.
## Coupled files
No changed-file couplings visible.
## Contract
Exports text sanitizer, notifier paths/arg builders, osascript script, and `runQuiet`.
## Invariants
Caps notify text at 180 chars; uses 5s spawn guard.