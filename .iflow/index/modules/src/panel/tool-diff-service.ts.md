## Responsibility
Builds tool-edit diffs, locates changed files, and reverts or replays edit hunks.

## Coupled files
Uses ACP JSON-RPC helpers and shared message, hunk, and turn-change modules.

## Contract
Exports `ToolDiffService` and its dependency interface.

## Invariants
Pre-edit snapshots drive post-edit diffs; reverted edits update tool block state.