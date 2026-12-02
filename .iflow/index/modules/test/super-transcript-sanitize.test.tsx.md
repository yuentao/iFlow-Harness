## Responsibility
Regression tests for `sanitizeTranscriptBlocks` and live progress rendering in the webview.

## Coupled files
Uses `shared/messages`, `webview/src/store`, `webview/src/App`, and `webview/src/components/ErrorBoundary`.

## Contract
Checks malformed blocks get missing text or entries while valid blocks keep identity.

## Invariants
Store inbound normalization prevents page-level ErrorBoundary on live progress.