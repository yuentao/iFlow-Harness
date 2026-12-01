## Responsibility
Tests streaming completion with thinking disabled and extra-body merge.
## Coupled files
src/acp/models-query.js; completion helpers path not shown.
## Contract
Uses a fake SSE gateway to check completion results and request bodies.
## Invariants
Uses timeoutMs and idleMs options; merges nested extra body.