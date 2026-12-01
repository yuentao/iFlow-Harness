## Responsibility
主会话（iFlow Harness，心流·驭光）系统提示词：核心准则、任务管理、软件工程工作流与验证要求。

## Coupled files
prompts/system-prompt-child.md（主/子会话提示词对）；命令来源 README.md、package.json；其余未确认。

## Contract
用 todo_write/todo_read 跟踪进度；无依赖任务并行执行；测试与构建命令取自 README.md、package.json 等现有配置。

## Invariants
不得假设标准测试命令；改代码后必须运行构建、lint、类型检查；验证失败须如实报告，不得弱化失败检查。