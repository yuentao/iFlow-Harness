# shared/super-agent-guard.ts

## Responsibility
Classifies child-agent shell commands, tool calls and file writes for allow/deny decisions in super-agent sessions.

## Coupled files
No coupled files confirmed in the inputs.

## Contract
Exports `classifyChildShellCommand`, `classifyChildToolCall`, `classifyChildFileWrite`, `extractShellCommand`, `isShellToolCall`, `pickChildPermissionOption`, plus types `ChildShellGuardContext`, `ChildShellDecision`, `ChildShellSeverity`, `ChildShellGuardResult`.

## Invariants
Protected repo paths `.git` and `.iflow/super` are denied for child writes. Destructive git, chdir and install-in-script commands are denied with a reason.
