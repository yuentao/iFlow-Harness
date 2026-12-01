## Responsibility
Contract test for unified super status source of truth.
## Coupled files
shared/super-status.js, shared/super-agent.js, src/qq/wiring.js
## Contract
Asserts terminal sets, aliases, QQ table and helpers match legacy behavior.
## Invariants
canceled non-terminal; empty/unknown false; aliases include done,error,aborted,interrupted,merged; key trims/lowercases.