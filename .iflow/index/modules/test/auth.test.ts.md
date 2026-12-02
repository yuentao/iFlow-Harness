## Responsibility
Vitest suite for credential storage and profile helpers.

## Coupled files
Coupled to src/acp/auth, shared/messages, and vitest.

## Contract
Covers credential save/load/clear, validation, and profile loading; imports maskKey.

## Invariants
Credential values are trimmed; malformed stored payloads load as null.