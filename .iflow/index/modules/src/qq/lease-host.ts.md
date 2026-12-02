## Responsibility
将跨窗口共享的 `vscode.Memento`（`globalState`）适配为 `QqLeaseStore`，负责租约脏值归一化与读写。

## Coupled files
依赖 `shared/qq-lease.ts` 提供的 `QQ_LEASE_KEY`、`QqLease` 与 `QqLeaseStore` 契约。

## Contract
导出 `createQqMementoLeaseStore(memento)`，返回包含 `get()` 与 `set(lease)` 的 `QqLeaseStore`。

## Invariants
不引入状态机；`set` 直接调用 `memento.update(QQ_LEASE_KEY, lease)` 避免先删后写产生并发覆盖空窗。