## Responsibility
Ensures the top-bar busy chip text reflects `initializingReason` instead of always saying a new session is being created.
## Coupled files
`webview/src/App.tsx`, `shared/messages.ts`, `test/helpers/store-mock.ts`
## Contract
Renders `App` in jsdom with a `useChat` shim over held state; mocks `webview/src/store` and `webview/src/i18n`.
## Invariants
Missing reason falls back to the new-session wording; reasons cover create session, delete session, delete message, rollback and restore.
