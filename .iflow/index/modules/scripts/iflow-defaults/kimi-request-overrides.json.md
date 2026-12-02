## Responsibility
Declarative request overrides applied to Kimi models, setting sampling defaults and forcing a reasoning effort.

## Coupled files
`scripts/harness.mjs`

## Contract
Top-level keys `version` and `requestOverrides`. Each entry has `pattern` (regex), `set`, `delete` and `setIfMissing` maps.

## Invariants
Pattern `^kimi-k3(?:$|[-.:])` targets kimi-k3 family ids. `set` pins `temperature` 1, `top_p` 0.95, both penalties 0. `delete` removes `thinking`; `setIfMissing` defaults `reasoning_effort` to `max`.