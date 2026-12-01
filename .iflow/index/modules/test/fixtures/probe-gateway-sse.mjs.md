## Responsibility
Direct gateway SSE probe that bypasses the CLI for the enhance template.
## Coupled files
`docs/feature-roadmap-2026-10.md`
## Contract
Reads `~/.iflow/settings.json` profile. Posts streaming chat completions. Prints SSE delta keys and finish reasons. Key is never printed.
## Invariants
Requires a configured API profile. Default draft references `docs/feature-roadmap-2026-10.md`. Uses node `http`/`https`.