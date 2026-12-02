## Responsibility
Tests the `/compress` command path through `ChatPanel`: prompt block contents, `historySyncBusy` and compress flags, cancel handling and the follow-up turn.

## Coupled files
`src/panel/panel.ts`, `shared/messages.ts` (`ContextRefUi`), `test/vscode-stub.ts`.

## Contract
`promptWithRetry` receives the compress prompt blocks; a `ContextRefUi` is attached; cancel state and per-call timeouts are recorded for assertions.

## Invariants
`ensureClient` and `ensureSuperAgentForDispatch` are stubbed; the real `promptWithRetry` is saved and restored around each case.
