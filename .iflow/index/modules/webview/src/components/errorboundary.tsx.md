## Responsibility
Render-phase error boundary that keeps the React tree alive, logs stacks and self-heals when `resetKey` changes or the user presses 重试.

## Coupled files
Uses `Button`, `ICON_DISPLAY`, `ICON_INLINE` from `webview/src/components/ui` and `t` from `webview/src/i18n`. Mounted by webview root and inline card callers.

## Contract
Class `ErrorBoundary extends Component<Props, State>`; `Props` has `children`, optional `resetKey`, optional `variant` (`"page"` | `"inline"`). `getDerivedStateFromError` and `componentDidCatch` are implemented.

## Invariants
Same-error retries and logs are throttled to one per `RETRY_COOLDOWN_MS`/`LOG_THROTTLE_MS`. A healed render or manual 重试 bypasses the throttle. `variant` picks the full-screen or inline fallback.