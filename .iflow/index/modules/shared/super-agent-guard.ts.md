# shared/super-agent-guard.ts

## Responsibility
Classifies child shell commands, tool calls, and file writes for super-agent permission guards.

## Coupled files
No imports visible in outline.

## Contract
Exports classifyChildShellCommand, classifyChildToolCall, classifyChildFileWrite, pickChildPermissionOption.

## Invariants
Protects .git and .iflow/super paths, guards workspace deletes/installs/links, and unwraps nested shells.