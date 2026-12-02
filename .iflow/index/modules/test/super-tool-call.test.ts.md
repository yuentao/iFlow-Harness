## Responsibility
结构化工具调用兜底纯逻辑测试：工具名归一、载荷合成与复用现有解析器。

## Coupled files
`shared/super-tool-call.ts`、`shared/super-agent.ts`。

## Contract
覆盖工具名分类、载荷合成、`parseSuperToolCall`、`parseSuperDelegationTasks` 与 `extractSuperActions`。

## Invariants
工具名严格整串归一，`super-agent-guard` 为 null；接受 `__`/`.` 命名空间前缀；`args` 可为对象或 JSON 字符串；合成围栏由现有解析器解析。