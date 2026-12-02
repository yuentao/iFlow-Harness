# test/message-list-feedback.test.tsx

## Responsibility
Tests MessageList copy feedback and transcript footer pill by initializing reason.

## Coupled files
Mocks `webview/src/store` and `webview/src/i18n`; imports `webview/src/components/MessageList`, `shared/messages`.

## Contract
Verifies copy success/failure feedback, focus mode, edit/resend controls, initializing labels.

## Invariants
Copy success resets after 2s; failure emits error toast; footer text follows `initializingReason`.