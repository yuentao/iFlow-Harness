## Responsibility
Probe using a local mock OpenAI endpoint. Checks that main-session settings.disallowed_tools removes run_shell_command, read_file, write_file and task from the model request tools.

## Coupled files
Reads MAIN_SESSION_DISALLOWED_TOOLS from src/panel/panel.ts. Imports dist/src/acp/client.js and dist/src/acp/cli-locator.js.

## Contract
Three paths: session/new with settings, session/new without settings as control, session/load with settings. Exit codes 0, 3, 1, 2.

## Invariants
The gating list is read from source to avoid drift. The control must expose the tools, else INCONCLUSIVE. No real tokens are spent.
