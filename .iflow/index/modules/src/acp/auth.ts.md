## Responsibility
Manages OpenAI-compatible credentials and named profiles in secret storage.
## Coupled files
shared/url.ts via normalizeBaseUrl import.
## Contract
Exports credential/profile types, secret keys, load/save/clear, active-profile helpers, maskKey, validateCredentials.
## Invariants
Secrets use fixed keys; validation trims and normalizes base URL; keys are masked.