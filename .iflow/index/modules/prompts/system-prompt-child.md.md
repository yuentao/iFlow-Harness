## Responsibility
Child-session system prompt that scopes a delegated sub-agent to one task.

## Coupled files
Loaded as a template by `prompts/index.ts`. Main-session counterpart is `prompts/system-prompt.md`.

## Contract
Child must not dispatch further child sessions or operate the main session's board, merge, retry or report lanes.

## Invariants
Child runs in an isolated worktree, implements directly, verifies, and commits on its own branch.
