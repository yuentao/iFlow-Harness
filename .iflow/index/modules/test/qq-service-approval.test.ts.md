## Responsibility
Vitest suite for QqService approval bridge, code verification, task actions and approval receipt formatting.

## Coupled files
test/qq-service.fixtures.js, src/panel/super-agent.js, shared/qq-task.js

## Contract
No exports; uses makeService, inbound, waitFor, lastTask and APPROVAL_CODE_PATTERN to drive commands and handleTaskAction.

## Invariants
Correct code allows once; wrong code rejected; approval first line shows task title while command keeps short id.