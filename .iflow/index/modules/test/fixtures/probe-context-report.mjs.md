## Responsibility
E2E probe for the context-report refactor. Checks session/new writes IFLOW_HARNESS_CONTEXT_FILE with the full systemPrompt, and IFLOW_ACP_CONTEXT_REPORT=0 suppresses the file.

## Coupled files
Spawns vendor/iflow-cli/bundle/entry.js with IFLOW_HARNESS=1. Uses node:child_process, node:readline, node:url, node:path, node:fs, node:os.

## Contract
REPO resolves from import.meta.url. Sends initialize and session/new only, so no prompt and no token spend.

## Invariants
The report carries the full final systemInstruction. Disabled runs write no file. Hard timeout is 120s.
