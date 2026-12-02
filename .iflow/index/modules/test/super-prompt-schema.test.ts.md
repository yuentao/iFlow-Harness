## Responsibility
校验 prompts/system-prompt.md 的 Super Agent 示例、super-agent-task 模板占位符、宿主解析器三处文本一致。

## Coupled files
`prompts/system-prompt.md`、`prompts/super-agent-task.md`、`prompts/index.ts`、`shared/super-agent.ts`

## Contract
用 renderPrompt 渲染 super-agent-task；用 parseSuperDelegationPayload、extractSuperDirectives 解析内联示例与围栏示例。

## Invariants
读文件后先把 CRLF/CR 归一化为 LF；示例串与解析器共用同一份文本；占位符清单与宿主渲染变量同源。
