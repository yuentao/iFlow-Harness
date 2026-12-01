## Responsibility
End-to-end probe: session/prompt returns usage.lastRequestInputTokens > 0; IFLOW_USAGE_REPORT=0 suppresses the field.

## Coupled files
Imports node:child_process and node:readline only.

## Contract
Spawns vendored CLI, prompts 'Reply with exactly: ok', asserts numeric usage; reruns with IFLOW_USAGE_REPORT=0.

## Invariants
ENTRY hardcoded to the vendored bundle/entry.js; hard timeout 180s; requires ~/.iflow/settings.json credentials.