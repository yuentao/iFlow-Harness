## Responsibility
结构化工具调用式派发/管理的宿主兜底：识别工具名与参数、重包成围栏文本再交给协议解析器校验。

## Coupled files
`shared/super-agent.ts`

## Contract
导出 `SuperToolCallKind`、`classifySuperToolName`、`classifySuperToolTitle`、`SuperToolCallKindResolution`、`resolveSuperToolCallKind`、`classifySuperToolArgs`、`synthesizeSuperToolCallBlock`、`SuperToolCallPayload`、`SuperToolCallFailure`、`SuperToolCallResult`、`parseSuperToolCall`、`parseSuperDelegationTasks`。

## Invariants
不复制任何校验逻辑：合法性、结构与上限沿用 `extractSuperDirectives` / `extractSuperActions`。零 VSCode / Node / 文件系统依赖。