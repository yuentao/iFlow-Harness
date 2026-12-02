## Responsibility
jsdom test of createMockHost postMessage handlers in the dev/browser preview path.

## Coupled files
`../shared/messages`, `../webview/src/store`.

## Contract
Deletes `acquireVsCodeApi`, calls `vi.resetModules()` per case, imports `useChat` and `initialSessionState`, sets `TEST_TIMEOUT_MS` to 20000.

## Invariants
`regenerate` and `editAndResend` answer with a toast; the unhandled-message `console.warn` stays uncalled.
