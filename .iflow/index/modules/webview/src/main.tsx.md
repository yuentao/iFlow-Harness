## Responsibility
Panel entry: mounts `<App />` inside a page-level `ErrorBoundary` via `createRoot`. Installs the host listener once and adds overlay scrollbar and select-all guards.

## Coupled files
`webview/src/App.tsx`
`webview/src/components/ErrorBoundary.tsx`
`webview/src/store.ts`
`webview/src/styles.css`

## Contract
Calls `setupHostListener()` at module load and ignores its disposer. Subscribes to `useChat((s) => s.state)` and passes it as `resetKey` to the page boundary.

## Invariants
Scrollbar class `scrolling` toggles via a 700ms debounced capture-phase `scroll` listener. Ctrl/Cmd+A is prevented except in inputs and editable elements.