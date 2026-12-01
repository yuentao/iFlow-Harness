## Responsibility
Webview entry: installs host listener, global scroll and select-all guards, and mounts the React app.

## Coupled files
webview/src/store.ts; ./App; ./components/ErrorBoundary; ./styles.css.

## Contract
Calls setupHostListener once. Renders RootBoundary with App under ErrorBoundary variant page.

## Invariants
Scroll class clears after 700ms. Ctrl/Cmd+A blocked outside editable controls. Boundary resetKey is useChat state.