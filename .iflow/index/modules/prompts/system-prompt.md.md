## Responsibility
Main-session system prompt for iFlow Harness (心流·驭光), covering core mandates, task management and software engineering workflows.

## Coupled files
`prompts/system-prompt-child.md`
`prompts/super-agent-task.md`
`prompts/model-metadata.md`

## Contract
Enforces parallel `todo_write`/`in_progress` batching, path construction from project root, and verification of tests, build, lint and typecheck before reporting done.

## Invariants
Report failures faithfully; never claim passing tests when output shows failures. Never weaken a failing check to produce a green result. Do not take significant actions beyond the request scope without confirmation.