## Responsibility
覆盖 super-agent 指令解析与去重：围栏代码块、DSML 标签、流式增量与去重键。

## Coupled files
- `prompts/super-agent-task.md`

## Contract
调用 extractSuperDirectives、SuperDirectiveScanner.push、superDirectiveDedupeKey 并断言扫描块与 end、pendingOpen 状态。

## Invariants
扫描器需支持分块输入；围栏内反引号与引号转义不得误判边界。