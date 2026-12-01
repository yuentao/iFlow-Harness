# scripts/iflow-defaults/stream-toolcall-repair.json

## Responsibility
定义流式工具调用 JSON 修复与解析失败处理配置。

## Coupled files
被 scripts/vendor-cli.mjs 同步。

## Contract
含 version、enabled、modelPatterns、onParseError、repairTruncatedJson 等。

## Invariants
默认启用修复，onParseError 为 drop，dropEmptyArgs 为 false。