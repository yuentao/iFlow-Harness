## Responsibility
Render-phase error boundary keeps the React tree alive with page or inline fallback.

## Coupled files
Imports `react`, `lucide-react`, `../i18n`, `./ui`.

## Contract
Exports `ErrorBoundary`; props `children`, `resetKey`, `variant` (`page` | `inline`).

## Invariants
Retries on `resetKey` change; throttles same-error retry/log to 1500 ms; manual retry is immediate.