## Responsibility
Security regression tests for QQ unbind authorization, admin confirmation codes, unknown binder and approval outcomes.
## Coupled files
Imports `./qq-service.fixtures.js`, `../src/qq/service.js`, `../src/qq/store.js`, `../src/panel/super-agent.js`.
## Contract
Uses makeService, inbound, waitFor, lastTask, APPROVAL_CODE_PATTERN; QqService, QqTaskStore, SuperPermissionDecision.
## Invariants
Non-binder non-admin cannot unbind; admin code is required and single-use; unknown binder denies privileged ops.