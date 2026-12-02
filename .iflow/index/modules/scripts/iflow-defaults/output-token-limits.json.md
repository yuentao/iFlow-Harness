# scripts/iflow-defaults/output-token-limits.json

## Responsibility
定义模型输出 token 下限与按正则匹配的分模型限额配置。

## Coupled files
被 scripts/vendor-cli.mjs 同步。

## Contract
含 version(1.0.0)、mode(floor)、defaultLimit(65536) 与 modelLimits。

## Invariants
qwen3 规则下限 65536，qwen2.5 规则下限 32768。