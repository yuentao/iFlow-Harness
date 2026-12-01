## Responsibility
流式工具调用修复配置，控制解析错误处理与截断 JSON 修复。

## Coupled files
scripts/vendor-cli.mjs

## Contract
JSON 字段：version、enabled、modelPatterns、onParseError、repairTruncatedJson、dropEmptyArgs、logDropped。

## Invariants
version=1.0.0；enabled=true；modelPatterns=[]；onParseError=drop；repairTruncatedJson=true；dropEmptyArgs=false；logDropped=true。