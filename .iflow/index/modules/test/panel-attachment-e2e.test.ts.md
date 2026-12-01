## Responsibility
End-to-end test for ChatPanel attachment flow: sends prompts, records blocks, checks regenerate.

## Coupled files
Imports panel, shared/messages, and vscode-stub per outline.

## Contract
Uses vitest; creates temp storage; asserts recorded prompt blocks.

## Invariants
No line numbers; mocks watchers; flushes microtasks.