## Responsibility
Regression tests for ErrorBoundary fallback, retry, and resetKey recovery.
## Coupled files
Uses ErrorBoundary, React test renderer, and jsdom.
## Contract
Throws during render, asserts fallback and console log, clicks retry, and changes resetKey.
## Invariants
Render errors do not unmount the whole tree; retry button recovers; resetKey auto-retries.