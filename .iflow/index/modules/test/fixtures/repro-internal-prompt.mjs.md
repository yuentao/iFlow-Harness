## Responsibility
Repro for enhance-prompt internal timeout; calls streamChatCompletion directly with profile resolution and enhance template.

## Coupled files
Imports dist/src/acp/complete.js, node:fs, node:os, node:path, node:url.

## Contract
Reads ~/.iflow/settings.json apiProfiles; supports --plain/--profile; streamChatCompletion with timeoutMs 180000, idleMs 90000.

## Invariants
Exits 2 if profile lacks baseUrl/apiKey. Salvages when reason is complete, timeout or stalled.