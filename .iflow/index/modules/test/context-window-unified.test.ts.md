## Responsibility
Regression tests that the usage bar and CLI paths share one context-window resolver via `resolveContextWindowAuthority`.

## Coupled files
`src/panel/panel.js`, `src/acp/cli-tokens-limit.js`, `shared/context-window.js`, `shared/session-state.js`, `test/vscode-stub.js`, `test/mock-acp-agent.mjs`

## Contract
Sets `IFLOW_HOME` to a temp dir, writes kernel settings, then asserts `barWindow()` equals CLI `resolveCliTokensLimit` output for the same model/overrides.

## Invariants
Both paths must yield equal windows. Settings are loaded from `IFLOW_HOME`, never `~/.iflow`.
