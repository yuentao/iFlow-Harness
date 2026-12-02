# shared/super-tool-call.ts

## Responsibility
将工具调用式超流体派发与管理载荷转为围栏文本，转交协议解析器处理。

## Coupled files
摘要含截断的 import 语句，导入源路径未见；调用 extractSuperDirectives 等。

## Contract
导出 classifySuperToolName、resolveSuperToolCallKind、parseSuperToolCall 等。

## Invariants
纯逻辑零 IO 依赖；不复制校验规则，占位符过滤与截断沿用协议解析器。