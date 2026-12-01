## Responsibility
验证 SuperAgentManager 的重试、合并、队列与 worktree 回收流程。

## Coupled files
耦合路径未在输入中完整确认。

## Contract
覆盖 spawn、排队、自动合并、附件与失败重试等用例。

## Invariants
测试使用真实 git 仓库与临时目录；超时上限 15 秒。