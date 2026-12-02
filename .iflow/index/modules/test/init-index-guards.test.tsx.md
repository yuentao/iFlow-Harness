## Responsibility
Guards while `/init` runs: new session, session switch (buttons and Alt+arrows/N) and message send are disabled when `initIndexRunning` is true.
## Coupled files
`webview/src/App.tsx`, `webview/src/components/Composer.tsx`, `webview/src/store/handlers/ui.ts`, `webview/src/store/handlers/context.ts`, `shared/messages.ts`, `test/helpers/store-mock.ts`
## Contract
Exercises `handleUiMessage` with `HandlerCtx`; mocks `webview/src/store`, `webview/src/i18n` and `webview/src/components/ui` (simplified `Dropdown`).
## Invariants
`HandlerCtx` carries `initIndexRunning`; `handleUiMessage` returns whether the terminal progress message was claimed.
