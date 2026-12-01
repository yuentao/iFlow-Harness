## Responsibility
Tests ChatPanel efficiency mode prompt assembly for steady/turbo, regeneration, and hidden child-session status.
## Coupled files
`src/panel/panel.js`, `prompts/index.js`, `test/vscode-stub.js`
## Contract
Sends turns; asserts prompt arrays include `EFFICIENCY_STEADY_PROMPT` and `EFFICIENCY_TURBO_PROMPT`.
## Invariants
Hidden child-session status turns do not alter visible efficiency mode; regeneration reuses mode prompt.