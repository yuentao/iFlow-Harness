## Responsibility
验证 super-agent 指令提取、扫描与去重逻辑。

## Coupled files
prompts/super-agent-task.md。

## Contract
覆盖 extractSuperDirectives、SuperDirectiveScanner、superDirectiveDedupeKey 与附件解析。

## Invariants
代码块外 JSON 不触发；流式片段可续扫；重复指令按键去重。