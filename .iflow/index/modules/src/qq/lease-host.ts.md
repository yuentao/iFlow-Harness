## Responsibility
QQ 单活租约的宿主适配：把 globalState 接成 QqLeaseStore，并归一化脏数据。

## Coupled files
shared/qq-lease.ts 提供纯判定逻辑与租约类型。

## Contract
导出 createQqMementoLeaseStore(memento)，返回带 get/set 的 QqLeaseStore。

## Invariants
update(key, undefined) 删除键；不先 unlink 再写；本文件不实现状态机。