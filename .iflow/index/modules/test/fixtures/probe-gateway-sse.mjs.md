## Responsibility
Direct gateway SSE probe bypassing the CLI: prints every SSE event's delta keys, finish_reason and `[DONE]` for the enhance template.

## Coupled files
`~/.iflow/settings.json`

## Contract
Reads current API profile from `~/.iflow/settings.json`. POSTs `/chat/completions` with `stream:true`. Accepts `--profile=` and `--draft=`; `--plain` selects a default draft. API key is never printed.

## Invariants
Imports `node:fs`, `node:os`, `node:http`, `node:https`, `node:path`. Uses `profile.baseUrl`, `profile.modelName`, `profile.apiKey`.
