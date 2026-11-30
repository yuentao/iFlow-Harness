## Responsibility
Single source of gateway error text regexes for overflow and rate-limit detection.

## Coupled files
Consumed by `shared/error-advice.ts` and `src/acp/jsonrpc.ts`.

## Contract
Exports `CONTEXT_OVERFLOW_RE` and `RATE_LIMIT_RE` as plain `RegExp` values.

## Invariants
No imports; safe for host and webview bundles.