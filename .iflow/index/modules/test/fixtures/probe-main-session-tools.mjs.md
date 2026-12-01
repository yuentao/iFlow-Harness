## Responsibility
Probe main-session disallowed tools with a local mock OpenAI-compatible endpoint.
## Coupled files
`src/panel/panel.ts`
## Contract
Reads `MAIN_SESSION_DISALLOWED_TOOLS` from `panel.ts`. Checks model request `tools` for session/new and session/load.
## Invariants
Must block `run_shell_command`, `read_file`, `write_file`, `task`. Control must expose them else inconclusive. Exit codes 0/3/1/2.