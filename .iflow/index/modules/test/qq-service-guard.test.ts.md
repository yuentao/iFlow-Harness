## Responsibility
覆盖 QqService discard 守卫、取消失败、终态粘性、prune、脱敏与重启补发。
## Coupled files
依赖共享夹具 `test/qq-service.fixtures.ts`；使用 QQ_MAX_TRACKED_PROGRESS_SLOTS 与 QqTaskStatus。
## Contract
验证非终态 discard 拒绝、--force 强制丢弃、终态无需 force、commitStatus 幂等。
## Invariants
丢弃是独立终态 discarded；取消不等于处置产物；终态不可回退。