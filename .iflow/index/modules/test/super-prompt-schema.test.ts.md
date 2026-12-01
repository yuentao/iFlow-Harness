## Responsibility
验证 Super Agent 提示词模板、示例载荷与任务书占位符一致。
## Coupled files
- `prompts/system-prompt.md`
- `prompts/super-agent-task.md`
## Contract
断言模板包含依赖/批量示例；`parseSuperDelegationPayload` 解析成功；占位符与 `renderPrompt` 渲染一致。
## Invariants
示例字符串逐字出现在模板；CRLF/CR 归一化为 LF；循环或悬空依赖被拒绝。