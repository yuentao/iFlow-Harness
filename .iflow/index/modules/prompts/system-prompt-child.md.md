## Responsibility
System prompt for an iFlow CLI child session executing one delegated task.
## Coupled files
Companion to prompts/super-agent-task.md.
## Contract
Restricts work to the delegated task and requires verification before reporting completion.
## Invariants
Child sessions cannot dispatch child sessions or operate the main board; project memory holds repo-specific facts only.