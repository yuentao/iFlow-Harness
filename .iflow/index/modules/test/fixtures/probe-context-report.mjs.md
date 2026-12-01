## Responsibility
E2E probe for the ACP context report written on `session/new`.
## Coupled files
`vendor/iflow-cli/bundle/entry.js`
## Contract
Starts CLI with `IFLOW_HARNESS_CONTEXT_FILE`. Verifies full `systemPrompt`. `IFLOW_ACP_CONTEXT_REPORT=0` suppresses the file.
## Invariants
No prompt is sent. Paths resolve from fixture directory. Hard timeout is 120s.