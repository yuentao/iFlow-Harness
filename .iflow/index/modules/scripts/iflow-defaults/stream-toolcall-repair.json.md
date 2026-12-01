## Responsibility
配置流式工具调用 JSON 解析失败时的修复与丢弃策略。

## Coupled files
- scripts/vendor-cli.mjs 将 scripts/iflow-defaults 同步到 vendor/iflow-defaults。

## Contract
键：version、enabled、modelPatterns、onParseError、repairTruncatedJson、dropEmptyArgs、logDropped。

## Invariants
modelPatterns 为空表示不按模型过滤；onParseError 为 drop；repairTruncatedJson 为 true；dropEmptyArgs 为 false。