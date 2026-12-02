## Responsibility
System prompt for a child (SubAgent) session of iFlow CLI, restricted to the single delegated task.

## Coupled files
`prompts/super-agent-task.md`
`prompts/system-prompt.md`

## Contract
Declares roles, core mandates, task management rules with `todo_write`/`todo_read`, and parallel tool-call workflow. Child commits on its own branch in an isolated worktree.

## Invariants
Child does not operate the main session's board, merge/retry/report lanes, and does not dispatch further child sessions. Project memory files hold project-scoped facts only. Verification must be run and reported faithfully.