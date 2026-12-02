## Responsibility
Central ChatPanel for the VS Code webview, sessions, model calls, tools, memory maintenance, and routing.

## Coupled files
No in-repo imports are confirmed in the bounded excerpt.

## Contract
Exports ChatPanel, mainSessionSettings, stripFileMentions, and MAIN_SESSION_MODE.

## Invariants
Main session mode is smart; allowed/disallowed tool lists gate tools; memory-maintenance lock TTL is 30 minutes.