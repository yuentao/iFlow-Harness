## Responsibility
Checks SA-3 commit-contract alignment across on-disk prompts, runtime-loaded prompts, and `buildTaskPrompt` worktree briefs.

## Coupled files
`prompts/system-prompt.md`, `prompts/system-prompt-child.md`, `prompts/super-agent-task.md`, `prompts/index.ts`, `src/panel/super-agent.ts`

## Contract
`loadPrompt()` output must equal the normalized on-disk file text for all three prompts. `buildTaskPrompt` briefs must contain the `CANONICAL_CONTRACT` sentences verbatim. Child prompt drops main-session orchestration sections.

## Invariants
`git add -A && git commit -m "<message describing the change>"` and `commits any changes you leave uncommitted` are also relied on by `super-agent-manager.test.ts` and must not be reworded.
