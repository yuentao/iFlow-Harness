## Responsibility
Probe that the main session lacks the task tool. Two sessions in one CLI process compare settings.disallowed_tools=["task"] against no settings.

## Coupled files
Imports dist/src/acp/client.js and dist/src/acp/cli-locator.js. Reads profiles from ~/.iflow/settings.json.

## Contract
Default mode runs session/new A/B. --load mode runs session/new then session/load. Flags --load and --profile.

## Invariants
Session A must make 0 task tool calls. Control B must make more than 0, else the probe is inconclusive. --load requires 0.
