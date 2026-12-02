## Responsibility
Defines output token limit floors for model patterns.

## Coupled files
No coupled files confirmed in the provided outline.

## Contract
`mode` is `floor`, `defaultLimit` is 65536, and `modelLimits` maps qwen patterns to limits.

## Invariants
`^qwen3` maps to 65536; `^qwen2\.5` maps to 32768.