## Responsibility
Checks the SA-3 commit contract across system prompts, task template, and `buildTaskPrompt` text.

## Coupled files
`test/super-agent-contract.test.ts`, `prompts/index.js`, `src/panel/super-agent.ts`, `prompts/system-prompt.md`.

## Contract
Reads on-disk prompts and compares runtime loading; asserts child prompt strips orchestration while keeping anchors.

## Invariants
Canonical commit phrases appear verbatim in both prompt and worktree brief; loaded text equals file text.