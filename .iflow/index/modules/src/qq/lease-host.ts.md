## Responsibility
把 globalState Memento 适配为 QQ 单活租约存储，并归一化脏租约。

## Coupled files
输入未列出可确认的耦合文件路径。

## Contract
导出 createQqMementoLeaseStore；返回 get/set，读写 QQ_LEASE_KEY。

## Invariants
update(key, undefined) 删除租约；不先 unlink 再写，避免空窗覆盖。