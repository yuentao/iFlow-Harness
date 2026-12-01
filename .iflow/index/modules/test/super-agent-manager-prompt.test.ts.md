## Responsibility
覆盖 buildTaskPrompt 的任务提示、目录上下文与仓库提示加载。
## Coupled files
src/panel/super-agent.js；prompts/index.js；shared/super-agent.js；shared/messages.js。
## Contract
调用 buildTaskPrompt 并检查 FakeClient 收到的 prompt；loadPrompt 读取提示模板。
## Invariants
目录上下文写入提示；turbo 与 steady 仓库生成不同提示；任务文本保留标题与正文。