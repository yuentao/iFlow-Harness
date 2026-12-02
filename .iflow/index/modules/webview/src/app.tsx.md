# webview/src/App.tsx

## Responsibility
Top-level webview React component assembling header, session list, composer and settings panels from the chat store state.

## Coupled files
`webview/src/store.ts`, `webview/src/components/Composer.tsx`, `webview/src/components/ui.tsx`, `webview/src/i18n.ts`, `shared/messages.ts`.

## Contract
Exports `App()` plus internal helpers (`statusChip`, `formatSessionTime`, `ErrorBanner`) reading `useChat` selectors for status, sessions, approvals and settings.

## Invariants
Subscribes to store via selector hooks only. Theme/status derived from `useChat` state; no direct host messaging in this file.
