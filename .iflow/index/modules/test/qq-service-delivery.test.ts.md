## Responsibility
Tests QQ terminal-state mapping and result delivery: merge policy, failures, missing outcome, detail levels, retries.
## Coupled files
Imports `./qq-service.fixtures.js` and `../src/qq/service.js`; uses shared `../shared/qq-task.js` types.
## Contract
Uses makeService, inbound, seedTask, waitFor, summaryChunks, lastTask; QqResultDetail and progress constant.
## Invariants
autoMerge off yields needs_review; merge failure needs_review; errors failed; null outcome failed(no_outcome).