## Responsibility
定义输出 token 上限的默认配置模板。

## Coupled files
scripts/vendor-cli.mjs 负责同步该默认配置。

## Contract
含 mode、defaultLimit、modelLimits；mode 为 floor，defaultLimit 为 65536。

## Invariants
version 为 1.0.0；qwen3 限 65536，qwen2.5 限 32768。