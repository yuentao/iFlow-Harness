## Responsibility
E2E probe for the acp-context-report-refactor Mod: verifies `session/new` writes the `IFLOW_HARNESS_CONTEXT_FILE` report containing the full systemPrompt, and that `IFLOW_ACP_CONTEXT_REPORT=0` suppresses it.

## Coupled files
`vendor/iflow-cli/bundle/entry.js`

## Contract
Resolves paths relative to this file. Spawns ACP entry, sends `initialize` and `session/new`, polls the report file. No prompt is sent.

## Invariants
Imports `node:child_process`, `node:readline`, `node:url`, `node:path`, `node:fs`, `node:os`. Sets `IFLOW_HARNESS=1`. Hard 120s timeout kills the child.
