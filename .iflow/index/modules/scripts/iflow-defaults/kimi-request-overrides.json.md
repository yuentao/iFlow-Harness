## Responsibility
Default request overrides for Kimi K3 model ids.
## Coupled files
No coupled files confirmed by inputs.
## Contract
Pattern ^kimi-k3(?:$|[-.:]) sets temperature 1, top_p 0.95, zero presence/frequency penalties; deletes thinking.
## Invariants
version 1.0.0; requestOverrides is an array; reasoning_effort max is set if missing; only matching ids are affected.