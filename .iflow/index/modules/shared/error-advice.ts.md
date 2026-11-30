## Responsibility
Classifies raw error messages into `ErrorAdviceUi` next-step guidance.

## Coupled files
`shared/error-patterns.ts` supplies overflow and rate-limit patterns.

## Contract
`classifyErrorAdvice(message: string): ErrorAdviceUi | null` returns null for unknown errors.

## Invariants
Precedence: CLI-missing, overflow/rate-limit, auth/model, network.