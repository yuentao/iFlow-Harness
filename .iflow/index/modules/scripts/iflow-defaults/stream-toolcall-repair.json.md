## Responsibility
定义流式工具调用解析修复的默认开关配置。

## Coupled files
scripts/vendor-cli.mjs 负责同步该默认配置。

## Contract
含 enabled、modelPatterns、onParseError、repairTruncatedJson 等字段。

## Invariants
version 为 1.0.0；onParseError 为 drop，repairTruncatedJson 为 true。