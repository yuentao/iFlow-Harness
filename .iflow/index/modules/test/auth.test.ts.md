## Responsibility
Tests credential storage, validation, profiles, and key masking.
## Coupled files
src/acp/auth, shared/messages
## Contract
Round-trips save/load, rejects malformed payloads, and trims inputs.
## Invariants
Credentials use key iflow.openai-compatible; baseUrl strips trailing slashes.