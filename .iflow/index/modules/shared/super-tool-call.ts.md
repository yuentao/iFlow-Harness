# shared/super-tool-call.ts

## Responsibility
把 super-agent / super-agent-actions 工具调用帧载荷重新包成围栏文本，再交给既有协议解析器的纯逻辑。

## Coupled files
依赖 extractSuperDirectives、extractSuperActions、parseSuperDelegationPayload 与 SuperAction、SuperTaskSpec 类型。

## Contract
导出分类、合成、解析函数与 SuperToolCallKind / SuperToolCallResult 等类型；函数按名称、标题、参数判定 kind。

## Invariants
不复制校验逻辑：载荷合法性、任务与动作结构、占位符过滤、上限截断全部沿用协议解析器。
