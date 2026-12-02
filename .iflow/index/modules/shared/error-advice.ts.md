## Responsibility
Classifies raw error messages into `ErrorAdviceUi` next-step guidance for the error toast.

## Coupled files
Imports `shared/error-patterns.ts`; uses `messages` types.

## Contract
Exports `classifyErrorAdvice(message: string): ErrorAdviceUi | null`.

## Invariants
Unknown errors return null. Precedence: CLI-missing, overflow/rate-limit, auth/model, network.