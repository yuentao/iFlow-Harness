## Responsibility
Vitest suite for `buildTaskPrompt` and SuperAgentManager prompt content: attachment kinds, turbo and steady repo hints.

## Coupled files
Imports `src/panel/super-agent.js`, `prompts/index.js`, `src/panel/worktree.js`, `shared/super-agent.js`, `shared/messages.js`.

## Contract
`buildTaskPrompt` called directly for directory and file attachments; turbo and steady repos spawned via `makeManager`; 60000 ms timeouts.

## Invariants
`loadPrompt` is read from `prompts/index.js`; `setSuperWorktreeRootForTests` is installed in `beforeAll`.