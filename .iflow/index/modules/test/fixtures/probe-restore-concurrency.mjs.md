## Responsibility
Probes whether session/new and session/load can run concurrently on one ACP client without corrupting the session registry.

## Coupled files
Imports node:child_process, node:readline, node:fs, node:os, node:path, node:url; no repo source imports.

## Contract
Compares serial vs concurrent timing; asserts session id, second load, prompt reply, and no cross-session update crosstalk.

## Invariants
Exits 2 when IFLOW_CLI_ENTRY bundle/entry.js is missing. IFLOW_PROBE_SKIP_PROMPT=1 skips the model call.