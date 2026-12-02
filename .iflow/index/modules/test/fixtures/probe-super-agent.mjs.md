## Responsibility
End-to-end smoke probe for the super-agent pipeline: main ACP turn emits super directives, sub-agents spawn in temp git worktrees, then digest/report are validated.

## Coupled files
`test/fixtures/repro-approval-timeout.mjs`
`test/fixtures/vscode-stub-loader.mjs`

## Contract
Loads `dist/src/acp/client.js`, `cli-locator.js`, `complete.js`, `panel/super-agent.js` and super helpers. Reads `~/.iflow/settings.json` apiProfiles. Flags `--keep` and `--stage1 <n>`. Exit code nonzero when any check fails.

## Invariants
Each spawned sub-agent must reach a terminal status; completed ones must have `integration` set. Mutating tools are tracked via `FILE_MUTATING_TOOLS`.
