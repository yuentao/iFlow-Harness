## Responsibility
将结构化工具调用帧重新包成超流体围栏文本并复用现有协议解析。

## Coupled files
依赖 `extractSuperDirectives` / `extractSuperActions` 协议解析器；无 VSCode/Node 依赖。

## Contract
导出 `classifySuperToolName`、`resolveSuperToolCallKind`、`synthesizeSuperToolCallBlock`、`parseSuperToolCall`、`parseSuperDelegationTasks`。

## Invariants
不复制载荷校验逻辑；冲突工具名返回 `conflict`；动作种类含 retry/cancel/answer/cleanup。