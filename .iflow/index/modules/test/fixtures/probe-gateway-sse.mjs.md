## Responsibility
Direct gateway SSE probe that bypasses the CLI. POSTs the enhance template to the profile's /chat/completions and prints each SSE event's delta keys.

## Coupled files
Reads apiProfiles from ~/.iflow/settings.json. Uses node:http, node:https, node:fs, node:os and node:path.

## Contract
Flags --profile=<name>, --draft=<text> and --plain. Defaults to currentApiProfile and the feature-roadmap M2 draft.

## Invariants
The API key is never printed. Model and baseUrl come from the resolved profile.
