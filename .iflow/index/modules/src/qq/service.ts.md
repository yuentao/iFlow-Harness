## Responsibility
QQ 服务编排；任务分发、审批/回答、投递、主会话注入、限流与去重。
## Coupled files
src/qq/settings-host.ts（设置读写）。
## Contract
导出 QqServiceDispatchInput/Result、QqServiceTaskOutcome、QqDeliveryOutcome、QqRemoteQuestion、formatQqQuestionNotice、QqMainInjectInput/Result、QqServiceHost、QqServiceOptions、QqTaskAction 及超时常量。
## Invariants
审批/回答超时由 QQ_APPROVAL_TIMEOUT_MS/QQ_ANSWER_TIMEOUT_MS；投递最多 3 次、重试 400ms；去重窗口 15s、相似阈值 0.4；保留 30 天。