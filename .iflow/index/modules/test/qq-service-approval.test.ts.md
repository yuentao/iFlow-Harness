## Responsibility
覆盖 QqService 审批桥：验证码校验、审批回执标题、approve/deny 命令与任务收尾。

## Coupled files

## Contract
断言 onPermission 收到决策；/qq approve|deny 参数保留短 id；首行用任务标题。

## Invariants
错误验证码不放行；等待审批状态可观测；任务最终进入 succeeded。