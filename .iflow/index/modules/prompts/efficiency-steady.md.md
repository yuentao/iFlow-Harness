## Responsibility
Restores the default workflow after turbo mode: full exploration, verification and self-checks, confirm before uncertain steps.

## Coupled files
Counterpart of `prompts/efficiency-turbo.md`.

## Contract
Single bracketed notice line announcing `[Exited turbo mode; default rules restored]`.

## Invariants
Applies from the turn it is injected. Requires no tool calls and no placeholder substitution.
