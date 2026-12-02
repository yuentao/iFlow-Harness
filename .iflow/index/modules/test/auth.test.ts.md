## Responsibility
Tests credential storage and profile helpers in `src/acp/auth` plus `validateAuthForm` from `shared/messages`.

## Coupled files
- `src/acp/auth.ts`
- `shared/messages.ts`

## Contract
Uses an in-memory `SecretStore`. Covers `loadCredentials`, `saveCredentials`, `clearCredentials`, `validateCredentials`, `loadProfiles`, `saveProfiles`, `getActiveProfileName`, `setActiveProfileName`, `maskKey`.

## Invariants
Malformed payloads yield null. `validateCredentials` trims values and strips trailing slashes from baseUrl.