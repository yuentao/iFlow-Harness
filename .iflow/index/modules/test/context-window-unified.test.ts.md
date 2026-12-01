## Responsibility
Regression tests that webview usage bar and CLI token limit share one context-window resolver.
## Coupled files
Uses ChatPanel, cli-tokens-limit, shared context-window, session-state, and vscode-stub.
## Contract
Sets IFLOW_HOME to a temp dir and writes kernel settings to compare bar and CLI windows.
## Invariants
Same model/profile/override input must produce equal window on both paths; no dev-machine settings dependency.