## Responsibility
SA-3 提交契约三处对齐：系统提示、子会话提示与任务书逐字一致。

## Coupled files
- prompts/system-prompt.md
- prompts/super-agent-task.md
- prompts/system-prompt-child.md
- src/panel/super-agent.ts

## Contract
`loadPrompt` 返回文本与磁盘文件逐字相同；`buildTaskPrompt` 的 worktree/repo/directory 档包含统一提交短句。

## Invariants
子会话提示裁掉主会话编排段，保留角色锚点与全部动态 token。