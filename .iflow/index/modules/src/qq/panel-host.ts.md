## Responsibility
通过注入端口编排 QQ 任务派发、等待、取消、合并与结果投递。

## Coupled files
- `src/qq/pending-users.ts`

## Contract
导出 createQqServiceHost、QqHostPorts、QqSettleTimeoutError、stopReasonForSuperStatus。

## Invariants
不 import vscode、不 spawn 进程、不读磁盘；等待超时抛 QqSettleTimeoutError；缺摘要用占位文案。