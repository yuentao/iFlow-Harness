## Responsibility
Regression locks for the internal-host-strip loader and its vendored bundle.
## Coupled files
`vendor/iflow-fork/bundle/internal-host-strip-loader.cjs`, `vendor/iflow-fork/bundle/iflow.js`
## Contract
Checks patch anchors/sentinels, cloud-host guards, base URL scrubbing, web-tool filtering and kill switch.
## Invariants
Committed bundle stays unpatched; patches round-trip; env switch 0 or false restores upstream behavior.