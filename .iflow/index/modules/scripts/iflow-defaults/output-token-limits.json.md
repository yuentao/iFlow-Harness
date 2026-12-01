## Responsibility
Defines floor limits for model output token counts.
## Coupled files
scripts/vendor-cli.mjs
## Contract
JSON config with version, mode, defaultLimit, and modelLimits pattern/limit entries.
## Invariants
mode floor; defaultLimit 65536; ^qwen3 limit 65536; ^qwen2.5 limit 32768.