## Responsibility
jsdom regression tests for `ErrorBoundary`: render-phase throw shows fallback instead of unmounting the tree.

## Coupled files
`webview/src/components/ErrorBoundary`

## Contract
Renders throwing child, asserts fallback, logs, 重试 recovery, and auto-retry on `resetKey` change; silences console.error via spy.

## Invariants
Boundary logs its own render error line. Fallback recovers on resetKey change without tab reopen.
