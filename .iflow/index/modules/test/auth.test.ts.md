## Responsibility
Tests credential storage, profile persistence, active-profile selection, masking, and form validation.
## Coupled files
Depends on auth helpers, shared form validation, and vitest.
## Contract
Uses an in-memory SecretStore and checks malformed payload handling plus trimming and URL normalization.
## Invariants
Empty stores return null; malformed JSON returns null; baseUrl loses trailing slashes.