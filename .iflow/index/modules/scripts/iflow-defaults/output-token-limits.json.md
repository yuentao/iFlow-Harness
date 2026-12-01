## Responsibility
Defines output-token limits by model pattern.
## Coupled files
scripts/vendor-cli.mjs copies scripts/iflow-defaults into vendor defaults.
## Contract
Top-level version, mode floor, defaultLimit 65536, modelLimits pattern and limit rows.
## Invariants
qwen3 rows cap at 65536; qwen2.5 rows cap at 32768.