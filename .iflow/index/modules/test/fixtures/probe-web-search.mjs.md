## Responsibility
Probe: IFLOW_WS_ENGINES=bing yields 'Searched web' returnDisplay without auth rejection; IFLOW_WEB_SEARCH=0 reverts.

## Coupled files
Imports node:child_process and node:readline; references test/fixtures/probe-usage-report.mjs for credential assumptions.

## Contract
Spawns CLI via IFLOW_CLI_ENTRY, collects session/update text, asserts search marker and absence of '90402'.

## Invariants
Hard timeout 240s. Requires ~/.iflow/settings.json credentials; engine list set by IFLOW_WS_ENGINES.