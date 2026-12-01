## Responsibility
Child shell-command and file-write guard for super-agent sessions.
## Coupled files
No coupled files confirmed.
## Contract
Exports child shell/tool/file classifiers, extractShellCommand, isShellToolCall, and pickChildPermissionOption.
## Invariants
Protected paths include .git and .iflow/super. Destructive git and install/link operations are denied.