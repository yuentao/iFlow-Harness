## Responsibility
Tests structured tool-call fallback parsing.
## Coupled files
shared/super-tool-call.js, shared/super-agent.js
## Contract
Covers classifySuperToolName, parseSuperToolCall, synthesizeSuperToolCallBlock, parseSuperDelegationTasks and kind resolution.
## Invariants
Names normalized whole-string; namespaced prefixes accepted; args object or JSON string; invalid/scalar null; fence reuses existing parser.