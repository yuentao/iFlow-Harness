## Responsibility
QQ 宿主适配器：通过注入端口编排派发、等待、取消、合并与投递。

## Coupled files
src/qq/pending-users.ts 提供 QqPendingUserInput；其余能力经 QqHostPorts 注入。

## Contract
导出 QqHostPorts、QqHostOptions、QqHostTaskOutcome、QqSettleTimeoutError、stopReasonForSuperStatus、createQqServiceHost。

## Invariants
不 import vscode、不 spawn、不读磁盘；缺摘要用 QQ_MISSING_SUMMARY_TEXT；等待超时抛 QqSettleTimeoutError。