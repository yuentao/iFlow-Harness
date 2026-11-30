## Responsibility
Super-session limits, status, reports, pending questions, isolation, integration, and delegation helpers.
## Coupled files
shared/super-board.ts imports this file; shared/session-state.ts imports its delegation payload parser.
## Contract
Exports limit constants and clamps, SuperReport, SuperPending, SuperIsolation, SuperIntegration, withIntegration.
## Invariants
Concurrency clamps 1-20; attempts 1-5; worktrees up to 100; terminal status ends active sessions.