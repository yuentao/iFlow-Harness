## Responsibility
QQ 服务编排层：任务分发、结果投递与去重、远程提问、主会话注入，并集中定义超时与限额常量。

## Coupled files

## Contract
导出 formatQqQuestionNotice、buildQqMainPrompt、qqDetailProfile、QQ_READONLY_DISALLOWED_TOOLS、QqServiceHost、QqServiceOptions、QqTaskAction 及超时/限额常量。

## Invariants
审批与回答超时各 30 分钟、最多 3 次尝试；解绑确认超时 5 分钟。投递尝试 3 次、间隔 400ms。