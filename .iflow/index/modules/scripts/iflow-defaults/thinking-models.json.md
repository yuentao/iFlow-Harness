## Responsibility
思考模型规则配置模板，声明按模型模式改写请求体的方式。

## Coupled files
- scripts/vendor-cli.mjs 将 scripts/iflow-defaults 同步到 vendor/iflow-defaults。

## Contract
键：version、models；每项含 pattern、supportsThinking、thinkingRequest、nonThinkingRequest、supportedReasoningLevels、setNested。

## Invariants
thinkingRequest 用 delete 与 set 改写请求体；setNested 键名含点号表示嵌套字段；supportedReasoningLevels 取 low、medium、high。