## Responsibility
Regression tests for the webview ErrorBoundary white-out fix: fallback rendering, logging, retry, and resetKey auto-retry.

## Coupled files
`webview/src/components/ErrorBoundary`, React, React DOM client, `vitest`.

## Contract
Asserts render-phase throws show fallback, log `[iflow] render error`, recover via 重试, and retry on `resetKey`.

## Invariants
React tree stays mounted; retry button recovers; changing `resetKey` clears the error state.