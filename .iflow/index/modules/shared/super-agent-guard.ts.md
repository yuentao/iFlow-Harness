## Responsibility
Classifies child super-agent shell commands, denying installs, deletes, links and destructive git operations.

## Coupled files
No imports shown in the provided outline.

## Contract
Exports classifyChildShellCommand plus ChildShellGuardContext and ChildShellGuardResult types with allow or deny decisions.

## Invariants
Shell wrappers, node eval flags and install subcommands are inspected before a command is allowed.