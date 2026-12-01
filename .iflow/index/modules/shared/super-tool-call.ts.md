## Responsibility
把 super-agent / super-agent-actions 工具调用帧重包成围栏文本并交给现有解析器。

## Coupled files
无直接文件依赖；复用 extractSuperDirectives、extractSuperActions、parseSuperDelegationPayload。

## Contract
导出工具名/标题分类、类型解析、围栏合成与 parseSuperToolCall、parseSuperDelegationTasks。

## Invariants
不复制校验逻辑；载荷合法性、任务/动作结构、占位符过滤与上限截断沿用协议解析器。