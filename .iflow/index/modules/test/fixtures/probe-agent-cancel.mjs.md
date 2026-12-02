## Responsibility
E2E probe for _iflow/agent/cancel in the vendored CLI. Checks unknown agentId returns not_found and a real subagent can be cancelled mid-flight.

## Coupled files
Spawns vendor/iflow-cli/bundle/entry.js through node:child_process and reads frames with node:readline.

## Contract
Sends initialize, session/new, session/prompt and _iflow/agent/cancel. Answers session/request_permission, _iflow/user/questions and _iflow/plan/exit.

## Invariants
ENTRY and cwd are hardcoded to J:\git\iflow-harness. Unknown agentId must yield {stopped:false, reason:"not_found"}.
