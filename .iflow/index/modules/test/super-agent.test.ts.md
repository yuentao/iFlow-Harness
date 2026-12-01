## Responsibility
覆盖 super-agent 指令扫描、去重与提示词模板。
## Coupled files
读取 prompts/super-agent-task.md；依赖 extractSuperDirectives、SuperDirectiveScanner、superDirectiveDedupeKey。
## Contract
验证代码块、DSML、流式分块、JSON 转义、附件与去重键行为。
## Invariants
非 super-agent 代码块不触发；未闭合块保持 pending；重复任务按去重键合并。