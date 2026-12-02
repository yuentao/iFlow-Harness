## Responsibility
验证 super-agent 指令提取、流式扫描缓冲、去重键与附件解析。

## Coupled files
`prompts/super-agent-task.md`。

## Contract
对 extractSuperDirectives、SuperDirectiveScanner、superDirectiveDedupeKey 做解析、分段与去重断言。

## Invariants
只识别 fenced/DSML 指令；流式扫描保持 pendingOpen 与 end；非法 JSON 被忽略。