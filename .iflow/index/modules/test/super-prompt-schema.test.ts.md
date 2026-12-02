## Responsibility
断言 `prompts/system-prompt.md` 与 `prompts/super-agent-task.md` 中的示例与占位符和 shared 层解析器保持逐字一致。

## Coupled files
`prompts/system-prompt.md`、`prompts/super-agent-task.md`、`prompts/index.ts`、`shared/super-agent.ts`。

## Contract
`TASK_TEMPLATE_PLACEHOLDERS` 列出任务书模板允许的占位符；`TASK_TEMPLATE_VARS` 提供渲染变量。读取文件后统一做 EOL 归一化。

## Invariants
`DEPENDENCY_EXAMPLE` 与 `BATCH_EXAMPLE` 必须逐字出现在 system-prompt 中。`renderPrompt` 渲染结果不得残留未替换占位符。