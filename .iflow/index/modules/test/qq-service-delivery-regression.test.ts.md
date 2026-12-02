## Responsibility
Regression tests for QQ reply reliability gaps: running refresh, terminal delivery, fingerprint and projection changes.
## Coupled files
Imports `./qq-service.fixtures.js` and `../src/qq/service.js`; uses shared `../shared/qq-task.js` types.
## Contract
Uses makeService, inbound, seedTask, waitFor, lastTask; tests fingerprintChunks and qqTaskProjectionChanged.
## Invariants
Running refresh sends progress only; terminal result delivered once; changed results restore safely.