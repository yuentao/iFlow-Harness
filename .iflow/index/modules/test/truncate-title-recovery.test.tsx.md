## Responsibility
UI regression tests for truncated-text titles and tool-output recovery affordances.

## Coupled files
Imports `webview/src/components/ApprovalCard`, `Composer`, `MemoryCard`, `MessageList`, and `shared/messages`.

## Contract
Checks title attributes on truncated labels, OutputDetails for subagent output, and full-output access after eviction.

## Invariants
Truncated text carries `title`; subagent output uses `OutputDetails`; evicted cards keep full-output access.