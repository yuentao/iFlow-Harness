## Responsibility
Probe whether ACP `session/new` and `session/load` are safe to run concurrently on one CLI process, measuring serial vs concurrent restore timings.

## Coupled files
`test/fixtures/probe-usage-report.mjs`
`test/fixtures/probe-web-search.mjs`

## Contract
Driven by env vars `IFLOW_CLI_ENTRY`, `IFLOW_PROBE_CWD`, `IFLOW_PROBE_SKIP_PROMPT=1`. Spawns `entry.js --experimental-acp --stream` over stdio JSON-RPC; prints `[probe] ok:` lines and exits nonzero on failures.

## Invariants
Checks baseline serial `session/new`+`session/load`, concurrent `Promise.all`, post-load integrity and no cross-session `session/update` ids.
