## Responsibility
Defines shared regexes for gateway context-overflow and rate-limit error text.

## Coupled files
`src/acp/jsonrpc.ts`, `shared/error-advice.ts`.

## Contract
Exports `CONTEXT_OVERFLOW_RE` and `RATE_LIMIT_RE` as `RegExp`; no imports.

## Invariants
Patterns cover English and Chinese gateway phrasings; plain `RegExp` construction only.