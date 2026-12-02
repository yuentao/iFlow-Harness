## Responsibility
Regression tests for one shared context-window resolver across occupancy bar and CLI token-limit paths.

## Coupled files
`src/panel/panel.js`, `src/acp/cli-tokens-limit.js`, `shared/context-window.js`, `test/vscode-stub.js`.

## Contract
Asserts bar window and `resolveCliTokensLimit` agree for model, profile, settings, override, and unknown-model inputs.

## Invariants
One resolver authority; `IFLOW_HOME` isolates kernel settings; profile and settings top-level values are honored.