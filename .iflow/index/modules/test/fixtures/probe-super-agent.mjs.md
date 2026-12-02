## Responsibility
End-to-end smoke probe for SuperAgent delegation, worktrees, integration and digest reporting.

## Coupled files
`dist/src/acp/client.js`, `dist/src/acp/cli-locator.js`, `dist/src/acp/complete.js`, `dist/src/panel/super-agent.js`.

## Contract
Run `node test/fixtures/probe-super-agent.mjs`; `--keep` preserves temp repo and `--stage1` bounds stages.

## Invariants
Temporary git repo; main prompt must emit super directives; tasks must reach terminal states and integrate.