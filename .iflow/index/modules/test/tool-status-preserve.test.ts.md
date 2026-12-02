## Responsibility
Regression tests for preserving tool-call status when updates omit `status`.

## Coupled files
Imports `shared/session-state`, `shared/messages`, and `src/acp/protocol`.

## Contract
Covers statusless content/terminal updates, explicit terminal statuses, new blocks, and turn-end cleanup.

## Invariants
Completed/failed status survives statusless updates; explicit status overrides; new statusless blocks start pending.