## Responsibility
校验 prompts/system-prompt.md 与 prompts/super-agent-task.md 中 Super Agent 示例、模板占位符和渲染结果一致。

## Coupled files
prompts/system-prompt.md, prompts/super-agent-task.md, prompts/index.js, shared/super-agent.js

## Contract
读取模板文本并断言示例逐字存在；渲染任务书时占位符集合与宿主清单同源。

## Invariants
示例文本、解析器输入和子会话共用同一字符串；行尾归一化后逐字比较。