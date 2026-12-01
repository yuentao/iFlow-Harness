## Responsibility
定义思考模型规则配置模板。

## Coupled files
scripts/vendor-cli.mjs 负责同步该默认配置。

## Contract
含 models、thinkingRequest、nonThinkingRequest 等规则字段。

## Invariants
version 为 1；规则按模型 pattern 匹配并设置思考参数。