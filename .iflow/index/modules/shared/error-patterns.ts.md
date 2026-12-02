## Responsibility
Single source of regex patterns for gateway context-overflow and rate-limit errors.

## Coupled files
Consumed by `shared/error-advice.ts` and `src/acp/jsonrpc.ts`.

## Contract
Exports `CONTEXT_OVERFLOW_RE` and `RATE_LIMIT_RE` as case-insensitive `RegExp`.

## Invariants
Plain RegExp construction with no imports; safe in host and webview bundles.