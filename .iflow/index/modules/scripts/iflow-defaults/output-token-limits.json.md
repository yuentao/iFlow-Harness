## Responsibility
按模型名正则给出输出 token 上限，mode 为 floor。

## Coupled files
- scripts/vendor-cli.mjs 将 scripts/iflow-defaults 同步到 vendor/iflow-defaults。

## Contract
键：version、mode、defaultLimit、modelLimits；modelLimits 每项为 { pattern, limit }。

## Invariants
defaultLimit 为 65536；^qwen3 上限 65536；^qwen2\.5 上限 32768。