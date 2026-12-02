## Responsibility
Pins `buildSnapshotMessage` wire shapes for full snapshots and incremental tails.

## Coupled files
`test/snapshot-builder.test.ts`, `../src/panel/snapshot-builder.js`, `../shared/messages.js`, `../shared/super-agent.js`.

## Contract
Covers empty sessions, streaming tails, super-session UI, prompts, approvals, and version stamps.

## Invariants
State is a shallow shell copy; `blocks` keep reference; version, status, locale, and anchors match.