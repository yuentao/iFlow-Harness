## Responsibility
Defines default Kimi request overrides for OpenAI-compatible calls.
## Coupled files
scripts/vendor-cli.mjs
## Contract
JSON config with version and requestOverrides entries containing pattern, set, delete, setIfMissing.
## Invariants
Matches ^kimi-k3; sets temperature 1, top_p 0.95, zero penalties; deletes thinking; defaults reasoning_effort max.