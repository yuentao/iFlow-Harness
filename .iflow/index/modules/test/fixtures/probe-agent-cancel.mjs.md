## Responsibility
E2E probe for `_iflow/agent/cancel` in the vendored CLI.
## Coupled files
`vendor/iflow-cli/bundle/entry.js`
## Contract
Spawns CLI ACP. Unknown `agentId` must return `{stopped:false, reason:not_found}`. Real subagent cancel must return `{stopped:true}`.
## Invariants
Uses hardcoded Windows paths and 5s/30s/90s timeouts. Answers permission, questions, and plan requests.