## Responsibility
覆盖 SuperAgentManager UI 投影。覆盖 todos 合并、任务截断与 list 输出。

## Coupled files

## Contract
验证 plan 更新写入 todos。验证外部 todos 不覆盖已有项。验证长 task 在投影中截断。

## Invariants
投影来自会话状态。todos 保持顺序。长任务受长度上限约束。