## Responsibility
Front-end stability regression: notification audio context lifetime, ErrorBoundary self-heal throttling, snapshot/blockPatch normalization.

## Coupled files
`webview/src/App.tsx`, `webview/src/components/ErrorBoundary.tsx`, `webview/src/store.ts`, `shared/messages.ts`

## Contract
Provides fake `AudioContext`, `ResizeObserver` and `IntersectionObserver`; renders `App` and `ErrorBoundary` under `act` with JSDOM.

## Invariants
Mocks `webview/src/i18n`. Unhandled promise rejections and `console.error` render errors are captured per case; timers and stubs reset in `afterEach`.