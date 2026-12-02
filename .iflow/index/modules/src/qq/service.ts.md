## Responsibility
QQ 桥接核心调度、消息投递、主会话注入、审批/提问与幂等去重状态协调。

## Coupled files
无（当前摘要在 qqDetailProfile 处截断，未包含 import 语句）。

## Contract
导出 buildQqMainPrompt、formatQqQuestionNotice、qqDetailProfile 及服务输入输出接口。

## Invariants
投递最多 3 次、审批 3 次、幂等保留 30 天（上限 5_000 键）、相似回复窗口 15_000ms。