## Responsibility
Probe whether the main session lacks the `task` tool using A/B sessions.
## Coupled files
`src/panel/panel.ts`
## Contract
Imports built ACP client. Compares `settings.disallowed_tools: [task]` against no settings. `--load` checks `session/load`.
## Invariants
A must have 0 task calls. B must have >0 else inconclusive. Loaded session must have 0 task calls.