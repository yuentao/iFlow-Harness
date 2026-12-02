## Responsibility
校验结构化工具调用兜底纯逻辑：名字归一、载荷合成与复用现有协议解析器。

## Coupled files
`shared/super-tool-call.ts`
`shared/super-agent.js`

## Contract
导入 `classifySuperToolName`、`resolveSuperToolCallKind`、`synthesizeSuperToolCallBlock`、`parseSuperToolCall`、`parseSuperDelegationTasks`、`parseSuperDelegationPayload`，以及 `extractSuperActions`、`extractSuperDirectives`。

## Invariants
名字判定严格整串归一并接受 `__`/`.` 命名空间前缀；`super-agent-guard` 落空。空/非法/标量 args 返回 null。合成围栏文本必须能被现有解析器原样解析。
