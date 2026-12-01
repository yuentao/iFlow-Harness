## Responsibility
Tests credential storage, profile storage, active profile selection, masking, and form validation.
## Coupled files
`src/acp/auth`; `shared/messages`; `test/auth.test.ts`.
## Contract
Uses an in-memory `SecretStore`; asserts save/load/clear, malformed payload rejection, and credential trimming.
## Invariants
Empty credentials return null. Malformed JSON returns null. Base URLs lose trailing slashes; keys and names are trimmed.