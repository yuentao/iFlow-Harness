## Responsibility
Boots the webview root, installs host listeners, and wraps the app in a page-level `ErrorBoundary`.

## Coupled files
Couples to `webview/src/store.ts`; imports `./App`, `./components/ErrorBoundary`, `./styles.css`.

## Contract
Calls `setupHostListener()` once, registers scroll and Ctrl/Cmd+A guards, mounts `RootBoundary`.

## Invariants
Listener installs once; Ctrl/Cmd+A is blocked outside editable fields; page boundary resets on store state.