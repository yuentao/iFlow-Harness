## Responsibility
输出 token 上限配置，按模型正则覆盖默认限制。

## Coupled files
scripts/vendor-cli.mjs

## Contract
JSON 字段：version、mode、defaultLimit、modelLimits；modelLimits 项含 pattern 与 limit。

## Invariants
version=1.0.0；mode=floor；defaultLimit=65536；^qwen3 限 65536；^qwen2\.5 限 32768。